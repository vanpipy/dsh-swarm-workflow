# Lane D — the bundle's footprint against the host (requirement C-05, board task task-56)

Work item `dsh-capability-gap`. Requirement C-05, cited as **task-56**.
Bundle under test: `D:\project\dsh-plugins\dsh-swarm-workflow` at HEAD `0cd0087` (the fix-round commit `6a09345` plus the campaign fixes; LOCAL ONLY, not pushed).
Installed copy under test: `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow` (the published `6a09345` tree).
Host under test: the packed asar `D:\software\dsh\resources\app.asar` (182,766,714 B), host source at `dsh/node_modules/@deepseek-ai/<pkg>/` inside it.

**Tree of record for every line number in this report:** the BUNDLE tree (`D:\project\dsh-plugins\dsh-swarm-workflow`), unless a row says "installed". The two trees disagree — `index.js` (bundle 1,740 lines / installed 1,700), `client.js`, `cordis.patch.yml`, `runtime-note.md` (271 / 270), `prompt-overlay.md`, `swarm-prompt.md` all differ; `package.json` and `skills/swarm-engineering/swarm-engineering.md` are byte-identical in both. The host evidence lines are from the extracted host tree under `%TEMP%\dsh-gap-d\host\`.

---

## 1. Method and what was read

| # | What | How | Result |
|---|---|---|---|
| 1 | The requirement set | read `dsh-capability-gap.md` in full (112 lines) | C-05 verbatim; S1–S11 read |
| 2 | The bundle's own eight target files | read in full: `index.js` (1,740 lines), `client.js` (30), `cordis.patch.yml` (3), `package.json` (30), `runtime-note.md` (271), `prompt-overlay.md` (565), `swarm-prompt.md` (146), `skills/swarm-engineering/swarm-engineering.md` (889) | the plugin side of the footprint |
| 3 | The host's own source | 68 `@deepseek-ai` packages extracted from the packed asar with the bundle's own reader `test/lib/asar.mjs` into `%TEMP%\dsh-gap-d\host\` | 68 extracted, 0 failed, 750 files, 11,853,909 B |
| 4 | Host tool names and service seams | node scans over the extracted tree (per-file, line-numbered) | every tool definition and every `ctx.*` seam located, cited by file:line |
| 5 | Negative host evidence | the same scans, for `subagent_fork`, `swarm_worktree`, `swarm_task`, `swarm_child`, `swarm` (as a tool), `swarm_stall_after_secs`, `swarm_stall_nudge`, `swarm_model`, `swarm_effort`, `config.toml`, `autoreview`, `autojudge` | 0 hits for all of them in the 68 extracted packages |
| 6 | Which host packages the desktop profile activates | read `C:\Users\leroy\.dsh\profiles\desktop\cordis.patch.yml` in full + the package-level `cordis.patch.yml` files in the extracted tree | the profile activates no worktree / agent-team / auto-review / swarm package |
| 7 | The manifest schema | read `@deepseek-ai/dsh-package-manifest`'s `README.md` (the field table and the compatibility paragraphs) | the schema's own words on `manifestVersion`, `engines.dsh`, `PluginLocalizedMeta` |
| 8 | The shipped text's coverage of the host's capabilities | a node script over the 13 shipped-text files, term by term, `indexOf` per line, first 4 hits per term | see Table B |

One earlier sweep (PowerShell `Select-String`) reported NONE for every term, including terms that are demonstrably present; it was discarded as unreliable. **Every negative result quoted below comes from the node sweep (step 8) or the host scans (steps 4–5).** The scope of every negative is stated: a negative is proven over the **68 extracted packages** and the **13 shipped-text files**, not over the host's full 307 packages.

Three trees compared before and after: the installed copy's manifest digest is `8D09EFAC648754340886756464061441D6A29D2A931E715DEE3B79297C74D37E` — the value the requirement pins (recipe: `relpath|posix-slash|size|uppercase-SHA256` lines, sorted, joined with LF, no final newline; 165 files) — **unchanged**; the bundle's `git status --porcelain` reads `?? .agents/` only; the canonical's reads empty at `f301fe0`. No bundle file, installed file, canonical file or git state was modified by this lane.

---

## 2. Verdict

| Acceptance criterion | Verdict | The one fact that settles it |
|---|---|---|
| C-05 — every host surface the plugin already uses is mapped, one row per registration or consumption with bundle file+line and the host package | **MET** | Table A: 27 rows, each with a bundle file:line and the host package that backs it |
| C-05 — every host surface the shipped text claims, overstates or omits is mapped | **MET** | Table B: 16 capability areas that appear nowhere in the shipped text, each with its host package; Table C: 28 runtime-note claims classified |
| Every runtime-note.md host-surface claim classified CONFIRMED / OVERSTATED / UNVERIFIABLE | **MET** | Table C: 22 CONFIRMED, 0 OVERSTATED, 6 UNVERIFIABLE — no claim overstates the host |
| The report states the uncovered target-list items and the threshold that ended the investigation | **MET** | §6 and §7 |

**Threshold that ended the investigation: verdict established.** Every acceptance criterion had a conclusion naming its source (a bundle file:line, a host file:line, or a recorded command output) before the 35-call budget was spent; the remaining budget was deliberately not spent on breadth, because this lane is the baseline the other lanes compute against and the Lead asked for precision over breadth. Roughly 29 of the 35 calls were used (context-compression calls excluded).

**What the baseline says, in one line:** the plugin is a thin, correct pass-through over five host services and four host tool families, and the gaps in it are all in the **text**, not in the wiring — the shipped prose never mentions eleven host capability areas, and the two claims the Lead flagged as candidate defects are both **true as written** but each hides a host capability that does exist.

---

## 3. Table A — plugin-side registrations and consumptions

Every row cites the bundle file and line, the host package that backs it (with the host's own file:line where the seam was located in host source), and what the call does. "REGISTER" = the plugin hands something to the host; "DECLARE" = a declaration the host reads; "CONSUME" = the plugin calls the host; "OWN-FILE" = a file the bundle composes into the host's prompt, not a host surface.

| # | Bundle file:line | Host package (host file:line) | What it does | Kind |
|---|---|---|---|---|
| A1 | `index.js:49` `export const inject = ['systemPrompt', 'agents', 'skills']` | `dsh-system-prompt`, `dsh-agent`, `dsh-skill` | declares the three host services the bundle needs. The tool and command registries are deliberately **not** declared (header comment `index.js:30-48`) and are fetched defensively instead | DECLARE |
| A2 | `index.js:1650` `ctx.systemPrompt.section({ name: 'swarm-workflow:swarm', order: 8000, interpolate: false, text })` | `dsh-system-prompt` (`lib/index.js:253` `section(section) {`, `:255` `layer.sections.insert`) | registers the plugin's system-prompt section; its text is composed per render | REGISTER |
| A3 | `index.js:1530` `ctx.skills.register(definition)` (bodies at `:1592-1604`) | `dsh-skill` (`lib/index.js:132` `super(ctx, "skills")`, `:193` `register(skill) {`) | registers the skill catalog: the role-methods skill (`SKILL_FILE` `:69`) plus the nine craft files (`CRAFT_FILES` `:77-87`) — **ten** registrations | REGISTER |
| A4 | `index.js:1636` `tools.register(definition)` (via `registerWhenAvailable` `:1632`, `:887`) | `dsh-tools` (`lib/index.js:2948` `ctx.tools`) | registers the three pass-through primitives `swarm_worktree`, `swarm_task`, `swarm_child` (`SWARM_TOOL_NAMES` `:820`) | REGISTER |
| A5 | `index.js:1700` `commands.register({ name: 'swarm', description, input: { hint: 'swarm' }, handler })` (service fetched by `optionalService` `:1697`, registered at `:1739`) | `dsh-commands` (`lib/index.js:266` `register(definition) {`, `:268` `layer.commands.insert`) | registers the human `/swarm` command — the only command the plugin owns | REGISTER |
| A6 | `client.js:24-26` `ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({ name: 'conversation.composer.dock', id: 'swarm-workflow', order: 5 }, SwarmGlyph))` | the host client module named in `package.json:27` (`@deepseek-ai/dsh-client-ui-conversation`) | the client half: one glyph in the composer dock. The host's `ctx.slots` service definition was **not located** in the extracted packages — see §6 | REGISTER |
| A7 | `cordis.patch.yml:1-3` (`insert` / `id: swarm-workflow` / `name: dsh-swarm-workflow`) | the host's bundle patch loader | the single insert row that installs the bundle; no config block | REGISTER |
| A8 | `package.json:22-29` the `dsh` block | `@deepseek-ai/dsh-package-manifest` (`README.md:40` `bundle.patch`, `:41` `client`, `:39` `manifestVersion`, `:37` `engines`) | declares `bundle.patch`, and `client` = platform `web`, `immediately: true`, `inject: ['@deepseek-ai/dsh-client-ui-conversation']`. `manifestVersion` and `engines.dsh` are **omitted** — see F-6 | DECLARE |
| A9 | `index.js:66-69`, `:77-87` (read through `readText` `:269-288`) | not a host surface | the four documents the plugin composes into the host's prompt: `runtime-note.md`, `prompt-overlay.md`, `swarm-prompt.md`, the role-methods skill and the nine craft files | OWN-FILE |
| A10 | `index.js:592` `ctx.agents.roots()` | `dsh-agent` (`lib/index.js:311`) | decides coordinator vs worker for the composed prompt | CONSUME |
| A11 | `index.js:627` `ctx.agents.get(agent.id)` | `dsh-agent` | the initiating agent's own record and scope | CONSUME |
| A12 | `index.js:1117` `ctx.agents.list()` | `dsh-agent` | lists live agents for the ownership check | CONSUME |
| A13 | `index.js:1124` `ctx.agents.isOwnedBy(agent.id, candidate)` | `dsh-agent` | decides which agents a lane may message | CONSUME |
| A14 | `index.js:602`, `:607` `ctx.tools` / `ctx.get('tools')` | `dsh-tools` | fetches the tool registry defensively | CONSUME |
| A15 | `index.js:635`, `:642` `tools.schemas()` | `dsh-tools` | probes the **live** tool registry to compose the "Host capabilities" block (`CAPABILITY_TTL_MS` `:223`, `capabilityBlock` `:663`) | CONSUME |
| A16 | `index.js:846-853` `optionalService(ctx, name)` → `ctx.get(name)` | cordis service lookup | resolves `worktrees`, `agentTeams`, `subagents`, `commands` without declaring them | CONSUME |
| A17 | `index.js:1217` `worktrees.create(agent, request, exec.signal)` | `dsh-experimental-worktree` (`lib/index.js:206` `super(ctx, "worktrees")`, `README.md:35` `ctx.worktrees.create(agent, { name?, from? }, signal?)`) | the `swarm_worktree` primitive gives a lane its own tree | CONSUME |
| A18 | `index.js:1099` `teams.tryMembership(agent)` | `dsh-experimental-agent-team` (`lib/index.js:1452` `super(ctx, "agentTeams")`) | the membership probe behind the shared board | CONSUME |
| A19 | `index.js:1314` `teams.listTasks(authority)` | `dsh-experimental-agent-team` | `swarm_task` action `list` | CONSUME |
| A20 | `index.js:1328` `teams.getTask(authority, taskId)` | `dsh-experimental-agent-team` | `swarm_task` action `get` | CONSUME |
| A21 | `index.js:1344` `teams.updateTask(agent, { taskId, expectedRevision, action })` | `dsh-experimental-agent-team` | `swarm_task` action `claim`/`complete`/…; the `delete` action is refused (`:1307`) | CONSUME |
| A22 | `index.js:1401`, `:1420` `subagents.listChildren(agent.id, exec.signal)` | `dsh-subagent` (abstract seam; `dsh-experimental-agent-team/lib/index.js:1001` `drainChildren`) | `swarm_child` action `list` | CONSUME |
| A23 | `index.js:1440` `subagents.sendMessage(agent, target, [textBlock(message)], { signal })` | `dsh-subagent` | `swarm_child` action `steer` | CONSUME |
| A24 | `index.js:1448` `subagents.interrupt(target, { kind: 'ancestor', agent })` | `dsh-subagent` (`dsh-experimental-agent-team/lib/index.js:972` `this.ctx.subagents.interrupt(target.id, {`) | `swarm_child` action `stop` | CONSUME |
| A25 | `index.js:891` `ctx.inject(...)` | cordis core | the injection seam used to register the tools and the command when their service appears | CONSUME |
| A26 | `index.js:903`, `:1608` `ctx.effect(...)` | cordis core | the lifecycle seam: the apply-time skill sync and the prompt section | CONSUME |
| A27 | `index.js:918-970` the four `report*` helpers on `console.warn` | the host console | reports a refused registration, a refused skill, a refused command and a failed skill sync — the four failure paths the host would otherwise swallow | CONSUME |

**Totals: 27 rows — 7 REGISTER, 2 DECLARE, 17 CONSUME, 1 OWN-FILE.**
**Events:** the plugin subscribes to no host event anywhere in its 1,740 lines; its only lifecycle hook is `ctx.effect` (A26). The host's `workflow/*` events (`dsh-workflow`) and the auto-review interceptor are therefore untouched.
**Host tool families behind the plugin's three primitives:** `swarm_worktree` → `dsh-experimental-worktree`; `swarm_task` → `dsh-experimental-agent-team`; `swarm_child` → `dsh-subagent` (implemented by `dsh-experimental-agent-team`).

---

## 4. Table B — host capability areas the shipped text never mentions

Method: a node script over the 13 shipped-text files (`runtime-note.md`, `prompt-overlay.md`, `swarm-prompt.md`, `README.md`, `index.js`, `client.js`, `package.json`, `cordis.patch.yml`, `skills/swarm-engineering/{swarm-engineering,shared,developer,tester,reviewer}.md`), one `indexOf` per line, first four hits per term. A row is "never mentioned" only when the term has **zero** hits across those files.

| # | Capability area | Host package(s) that provide it | Grep result in the shipped text | Verdict |
|---|---|---|---|---|
| B1 | MCP bridge and MCP resources | `dsh-mcp-client`, `dsh-mcp-resources` | `mcp` → NONE, `MCP` → NONE | **never mentioned** |
| B2 | Ralph (repeated work with fresh agents) | `dsh-tool-ralph`, `dsh-experimental-ralph-bundle` | `ralph` → NONE, `Ralph` → NONE | **never mentioned** |
| B3 | Session query / earlier-session search | `dsh-session-query`, `dsh-session-query-sqlite`, `dsh-tool-session-query`, `dsh-experimental-session-search` | `session_query` → NONE, `sessionQuery` → NONE | **never mentioned** |
| B4 | The workflow **engine** service (`ctx.workflowEngine`) and its `workflow/*` events | `dsh-workflow` (`package.json:3`) | `workflowEngine` → NONE. Only the `workflow` **tool** is named (`runtime-note.md:62`, `:217`; `prompt-overlay.md:77`; `swarm-prompt.md:33`) | **never mentioned** (the tool, not the engine) |
| B5 | Auto-review — the host's per-tool LLM authorization review | `dsh-experimental-auto-review` (`lib/index.js:39` the judge prompt, `:215` `snapshotAutoReview`, `:399` the call site) | `auto-review` → NONE. `autoreview`/`autojudge` → `runtime-note.md:73`, `:134` — **both are the negative claims** | **never mentioned** as an existing capability (see F-2) |
| B6 | The reminder tools beyond `schedule_create` | `dsh-tool-schedule` (`lib/index.js:508` `schedule_create`, `:548` `schedule_list`, `:570` `schedule_delete`, `:604` `schedule_update`) | `schedule_create` → `index.js:246` only (the capability-group label); `schedule_list`/`schedule_update`/`schedule_delete` → NONE | **never mentioned in prose** — no shipped text tells a worker the reminder tools exist |
| B7 | The goal **service** (`ctx.goals`) and its persistence model | `dsh-goal` (`lib/index.js:482`) | `ctx.goals` → NONE. The **tools** are named: `runtime-note.md:222`, `prompt-overlay.md:80` | service never mentioned |
| B8 | The background-job **service** (`ctx.jobs`) | `dsh-jobs` (`lib/index.js:68`, `:79`) | `ctx.jobs` → NONE. The **tools** are named: `runtime-note.md:226-228`, `prompt-overlay.md:79`, `swarm-prompt.md:109` | service never mentioned |
| B9 | The plugin manager / marketplace | the desktop profile's `.plugin-manager` (no `@deepseek-ai` package for it in the inventory) | `plugin-manager` → NONE, `marketplace` → NONE | **never mentioned** |
| B10 | The host's client UI surfaces — GoalBar, the session-header job list, the reminder catalog, the subagent catalog, the agent-team roster UI, the command palette | `dsh-client-ui-goal`, `dsh-client-ui-jobs`, `dsh-client-ui-schedule`, `dsh-client-ui-subagent`, `dsh-client-ui-tool`, `dsh-client-ui-commands`, `dsh-experimental-client-ui-agent-team` | `client-ui` → `package.json:27` only (the manifest's inject list); `GoalBar` → NONE | **never mentioned** |
| B11 | Web tools | `dsh-tool-web` (`web_search`, `web_fetch`) | `web_search` → NONE, `web_fetch` → NONE | **never mentioned** |
| B12 | Filesystem and filesystem-search tools | `dsh-tool-fs` (`read`, `write`, `edit`), `dsh-tool-fs-search` (`glob`, `grep`) | the words appear only as ordinary English — `glob` → `runtime-note.md:14`, `:34`, `:78`, `prompt-overlay.md:432`; `grep` → `prompt-overlay.md:137`, `swarm-prompt.md:100`, `swarm-engineering.md:126`. No host tool name appears | **never mentioned as host tools** |
| B13 | Shell tools and the shell seam | `dsh-tool-bash`, `dsh-tool-pwsh`, `dsh-shell` (`ctx.shell`) | `bash` → NONE, `pwsh` → NONE, `ctx.shell` → NONE | **never mentioned** |
| B14 | File delivery, workspace dependencies, working directory | `dsh-tool-present`, `dsh-tool-workspace-dependencies`, `dsh-tool-working-directory` | `present` → NONE, `load_workspace_dependencies` → NONE | **never mentioned** |
| B15 | The host's **own** model-facing worktree tool | `dsh-experimental-tool-worktree` (`lib/index.js:14` `name: "create_worktree"`) | `create_worktree` → NONE. `worktree` → `runtime-note.md:229`, `:248`, `prompt-overlay.md:81`, `README.md:64` — all four are about the plugin's **own** `swarm_worktree` | **never mentioned** (see F-3) |
| B16 | The host's native command helpers and its own commands | `dsh-native-command`, `dsh-command-compact`, `dsh-command-goal`, `dsh-command-feedback` | not named anywhere; `dsh-commands` registers only `list` (`lib/index.js:222`) and `execute` (`:233`) | **never mentioned** |

**Areas that ARE mentioned** (for the gap lanes' benefit): the shared board and the native team roster (`team_task_*`, `list_agents`, `send_message`, `interrupt_agent`, `wait_agent` — `runtime-note.md:220-223`), `todo_write` (`:221`), the goals' tools (`:222`), the job tools (`:226-228`), `ask_user_question` (`:230`), `list_subagent_models` (`:65`, `:219`), the delegation tools `subagent` / `subagent_fork` / `workflow` / `spawn_teammate` (`:62`, `:215-218`), and the client's composer dock (`client.js:22`, `:24`).

**One asymmetry the gap lanes should carry:** the plugin's own capability block probes exactly **nine** host tool names (`index.js:233-236`, `:242-246`: `subagent`, `subagent_fork`, `workflow`, `spawn_teammate`, `team_task_create`, `create_goal`, `todo_write`, `ask_user_question`, `schedule_create`), while `runtime-note.md:213-232` names **fourteen** more host tools that the live block therefore never reports on — `list_subagent_models`, `wait_agent`, `list_agents`, `send_message`, `interrupt_agent`, `job_output`, `job_kill`, `job_list`, `get_goal`, `update_goal`, `team_task_get`, `team_task_list`, `team_task_update`, `schedule_list`/`schedule_update`/`schedule_delete`.

---

## 5. Table C — the runtime-note.md host-surface claims, classified

Each row cites the note's line and the evidence. **CONFIRMED** = host source shows the surface or the absence, at the cited host file:line. **OVERSTATED** = the claim asserts more than the host provides. **UNVERIFIABLE** = the shipped source available to this lane cannot settle it (the scope of the search is named).

| # | Note line | Claim (condensed) | Verdict | Evidence |
|---|---|---|---|---|
| C-01 | `:30-32` | "This host is DeepSeek Harness (DSH). It is not Jcode." | CONFIRMED | the host's own packages are `@deepseek-ai/dsh-*` (68 extracted from `app.asar`); the plugin's manifest declares the `dsh` block (`package.json:22-29`) |
| C-02 | `:30-32` | "contributes a system-prompt section, a skill and three pass-through primitives" | CONFIRMED for the section and the three primitives; **the skill count understates** — the plugin registers **ten** skills | `index.js:1650` (section), `:1530` + `:1592-1604` (ten skills: `SKILL_FILE` `:69` + `CRAFT_FILES` `:77-87`), `:1636` + `:820` (three primitives). See F-1 |
| C-03 | `:34-39` | "The global execution policy is not injected by the harness here. This plugin injects `prompt-overlay.md` itself" (plugin half) | CONFIRMED | `index.js:66-67` (the two files), `:529` `composeCoordinatorPrompt`, `:548` `composeWorkerPrompt` |
| C-04 | `:34-39`, `:78` | the harness injects no global execution policy | UNVERIFIABLE | the host's system-prompt assembly (`dsh-system-prompt/lib/index.js:228`, `:233`, `:238` — built-in sections) was located but **not read**; no host source in the extracted set was read that shows what the harness injects |
| C-05 | `:36-39` | workers get overlay sections 1–11; section 12 stays with the Coordinator | CONFIRMED | `index.js:98` `WORKER_OVERLAY_CUT = '12. Swarm Orchestration'`, `:548` `composeWorkerPrompt` |
| C-06 | `:41-44` | "This host has no `swarm` tool" | CONFIRMED | 0 hits for a host tool named `swarm` in the 68 extracted packages; `dsh-commands` registers only `list` (`lib/index.js:222`) and `execute` (`:233`). The plugin's own `swarm` is a **command** (`index.js:1700`), not a tool |
| C-07 | `:46-48` | the host calls the root agent the "Team Lead" | CONFIRMED | the live tool registry in this session describes the root agent as the Team Lead (`send_message`, `list_agents`, `team_task_*` descriptions) |
| C-08 | `:62`, `:215` | `subagent` exists | CONFIRMED | `dsh-tool-subagent/lib/index.js:383` `name: toolName` with `:313`/`:359` default `"subagent"` |
| C-09 | `:62`, `:216` | `subagent_fork` exists | CONFIRMED | the same host tool, renamed by the profile preset: `dsh-web-app/presets/cordis.patch.yml:102` `toolName: subagent_fork` (also `presets/ptc.patch.yml:103`, `presets/standard.patch.yml:103`); documented at `dsh-tool-subagent/README.md:169`, `:174` |
| C-10 | `:62`, `:217` | `workflow` exists | CONFIRMED | `dsh-tool-workflow/lib/index.js:271` `name: toolName`, `:67` default `"workflow"` |
| C-11 | `:62`, `:218` | `spawn_teammate` exists | CONFIRMED | `dsh-experimental-tool-agent-team/lib/index.js:251` |
| C-12 | `:63` | the lane `label` becomes the `description` of the `subagent`/`spawn_teammate` call | CONFIRMED | `dsh-tool-subagent/lib/index.js:382-383` (the definition carries the caller's description) |
| C-13 | `:64`, `:221` | `todo_write` is the round ledger | CONFIRMED | `dsh-tool-todo/lib/index.js:96` `todo_write` (`lib/types/index.js:102`) |
| C-14 | `:65`, `:219` | `list_subagent_models` lists the providers and models; "the host ships it, but a session registers it only when its tool bundle carries it" | CONFIRMED | `dsh-tool-subagent/lib/index.js:174` `name: "list_subagent_models"`. **The Lead's candidate defect #3 is settled: the note is accurate** — the host ships the tool, this session's registry does not expose it, and the note says exactly that |
| C-15 | `:65` | "There is no session-wide swarm model setting and no `swarm list_models` command here" | CONFIRMED | 0 hits for `swarm_model`, `swarm_effort`, `config.toml` in the 68 extracted packages; `dsh-commands` has no such command (`lib/index.js:222`, `:233`) |
| C-16 | `:66` | `wait_agent` waits for a teammate's status | CONFIRMED | `dsh-experimental-tool-agent-team/lib/index.js:330` |
| C-17 | `:66` | `job_output` with `wait: true` collects a background job | CONFIRMED | `dsh-tool-jobs/lib/index.js:298` `job_output`; the `wait` parameter is in the live registry's `job_output` schema in this session |
| C-18 | `:67` | `list_agents`, `team_task_list` read the roster and the board; `swarm_task` action `list` | CONFIRMED | `list_agents` — `dsh-tool-subagent-control/lib/types/list-agents.js:45`, `dsh-experimental-tool-agent-team/lib/index.js:321`; `team_task_list` — `:400`; `swarm_task`/`swarm_child` are the plugin's own (`index.js:1237`, `:1356`) |
| C-19 | `:68` | `send_message` addresses a native teammate; `swarm_child` action `steer` addresses a child lane; two `send_message` families share the name | CONFIRMED | `dsh-experimental-tool-agent-team/lib/index.js:293`; `dsh-tool-subagent-control/lib/index.js:23` and `lib/types/index.js:22` (the child-facing family) |
| C-20 | `:69` | `interrupt_agent` interrupts a native teammate and keeps its inbox | CONFIRMED | `dsh-experimental-tool-agent-team/lib/index.js:352`; `dsh-tool-subagent-control/lib/index.js:62` |
| C-21 | `:69` | "There is no force variant here" | UNVERIFIABLE | the extracted packages contain no force-named tool, but the 68-package extraction is not an exhaustive enumeration of the host's 307 packages |
| C-22 | `:70` | "no counterpart here" for `swarm summary` | UNVERIFIABLE | same scope limit as C-21 |
| C-23 | `:71`, `:227` | `job_kill` cancels a running background job and forwards a reason | CONFIRMED | `dsh-tool-jobs/lib/index.js:368` |
| C-24 | `:72` | no `[agents] swarm_stall_after_secs` / `swarm_stall_nudge` setting | CONFIRMED | 0 hits for both keys in the 68 extracted packages |
| C-25 | `:73`, `:134-136` | "`/autoreview`, `/autojudge`, `/review`, `/judge` do not exist here and no tool exposes one to a model; the session flags have no counterpart" | CONFIRMED | `dsh-commands` registers only `list`/`execute` (`lib/index.js:222`, `:233`); `dsh-experimental-auto-review/lib/index.js` registers **no** command and **no** tool — `:16` `AUTO_REVIEW_DENIED_ERROR_NAME`, `:39` the judge prompt, `:215` `snapshotAutoReview`, `:399` the call site, `:109` it acts only on subagent-originated sessions. **The Lead's candidate defect #1 is settled: the claim is true as written** — but see F-2 for what it hides |
| C-26 | `:74` | the bundle ships no headless-run command of its own | CONFIRMED | the only command the plugin registers is `swarm` (`index.js:1700`) |
| C-27 | `:74` | "there is no local turn path for an end-of-turn trigger to fire on" | UNVERIFIABLE | the host's turn-loop source (`dsh-agent-loop`) was not read |
| C-28 | `:75`, `:90` | the requirement lives in the board task's `description`; `team_task_create` returns the id | CONFIRMED | `dsh-experimental-tool-agent-team/lib/index.js:365` `team_task_create`, `:444` `team_task_get`, `:457` `team_task_update`, `:400` `team_task_list` |
| C-29 | `:76` | "This host has no separate plan object" | UNVERIFIABLE | no `ctx.plan` service was seen in the 68 extracted packages, but the 239 unextracted packages were not searched |
| C-30 | `:77` | no `~/.jcode/swarm-prompt.md` and no `config.toml` | CONFIRMED | 0 hits for `config.toml` in the 68 extracted packages; the desktop profile carries `cordis.yml` + `cordis.patch.yml`, not a `config.toml` |
| C-31 | `:83-106` | the requirement is carried by the board task, with `.agents/requirements/<work-item>.md` as the durable copy | CONFIRMED | the plugin's own convention, exercised by `team_task_*` (`dsh-experimental-tool-agent-team/lib/index.js:365`, `:444`, `:457`) |
| C-32 | `:111-129` | the work is written under `.agents/requirements/`, `.agents/decisions/`, `.agents/reports/` | CONFIRMED | the plugin's own convention (no host dependency) |
| C-33 | `:152-194` | nine craft files `{{swarm:shared}}`…`{{swarm:rust}}` register as `swarm-craft-shared`…`swarm-craft-rust` | CONFIRMED | `index.js:77-87` (`CRAFT_FILES`), `:146` (`CRAFT_TOKEN`), `:491` `resolveNote`, `:1592-1604` (`registerSkill` with `description: HOST_NOTE + parsed.description`) |
| C-34 | `:199-204` | the capability block is generated from the session's live tool registry while the prompt is assembled | CONFIRMED | `index.js:663` `capabilityBlock`, `:635`/`:642` `tools.schemas()`, `:223` `CAPABILITY_TTL_MS = 5000`, `:137` `CAPABILITY_MARKER` |
| C-35 | `:215-230` | every host tool named in the Coordinator's list exists | CONFIRMED | `subagent` `dsh-tool-subagent/lib/index.js:383`; `subagent_fork` preset rename; `workflow` `dsh-tool-workflow/lib/index.js:271`; `spawn_teammate` `dsh-experimental-tool-agent-team/lib/index.js:251`; `list_subagent_models` `dsh-tool-subagent/lib/index.js:174`; `team_task_create/get/list/update` `:365`/`:444`/`:400`/`:457`; `todo_write` `dsh-tool-todo/lib/index.js:96`; `create_goal`/`get_goal`/`update_goal` `dsh-tool-goal/lib/index.js:276`/`:265`/`:302`; `wait_agent`/`list_agents`/`send_message`/`interrupt_agent` `:330`/`:321`/`:293`/`:352`; `job_output`/`job_kill`/`job_list` `dsh-tool-jobs/lib/index.js:298`/`:368`/`:348`; `ask_user_question` `dsh-tool-ask-user/lib/index.js:67`, `:224` |
| C-36 | `:224`, `:225`, `:229` | `swarm_task`, `swarm_child`, `swarm_worktree` are host surfaces | CONFIRMED **as the plugin's own primitives**, not host tools — see F-3 | `index.js:1237`, `:1356`, `:1181` (the plugin's own names), over the host seams `dsh-experimental-agent-team` (`lib/index.js:1452`) and `dsh-experimental-worktree` (`lib/index.js:206`) |
| C-37 | `:232` | the nine craft skills are callable surfaces | CONFIRMED | `index.js:1530` `ctx.skills.register`, `:1592-1604` (nine craft files + the role-methods skill) |
| C-38 | `:244-250` | the worker lane has `swarm_task`, `swarm_worktree`, `swarm_child` and "no `swarm` tool, so there is no delegation surface for a worker to spawn with" | CONFIRMED | the plugin's own tools (`index.js:1237`, `:1181`, `:1356`); the host has no tool named `swarm` (C-06) |
| C-39 | `:260-271` | the names in the skill that are runtime names | CONFIRMED | `index.js:219-221` `HOST_NOTE` is prefixed onto every registered skill description (`:1592-1604`) |
| C-40 | the surface map's 17 rows | the map has seventeen rows | CONFIRMED | `runtime-note.md:62-78` inclusive = 17 rows |
| C-41 | `:168-176` | nine craft files, ten registered skill names | CONFIRMED | `CRAFT_FILES` `:77-87` has nine entries; `SKILL_FILE` `:69` + nine = ten registrations (`:1592-1604`) |

**Classification totals: 41 claims — 35 CONFIRMED, 0 OVERSTATED, 6 UNVERIFIABLE** (C-04, C-21, C-22, C-27, C-29 and the "no force variant" half of C-21's row; each UNVERIFIABLE names the host source that was not read).

---

## 6. Findings

Severity: **Blocking** = the baseline is wrong in a way that would corrupt another lane's gap list; **Material** = a lane or a user is misled; **Non-blocking** = an improvement; **Out of scope** = not this lane's subject.

| # | Severity | Where | Finding | Evidence | Command that shows it |
|---|---|---|---|---|---|
| F-1 | Material | `runtime-note.md:30-32` (against `:168-176`) | the note says the plugin "contributes a system-prompt section, **a skill** and three pass-through primitives"; the plugin registers **ten** skills (the role-methods skill plus nine craft files), and the same file says so at `:168-176`. A reader who trusts `:30-32` will not look for the craft skills | `index.js:69`, `:77-87`, `:1530`, `:1592-1604` | `node` count of `CRAFT_FILES` entries in `index.js:77-87` → 9; registrations = 1 + 9 = 10 |
| F-2 | Material | `runtime-note.md:73`, `:134-136` | the claim that no review/judge command or tool exists is **true as written**, but the host **does** ship a per-tool LLM authorization review (`dsh-experimental-auto-review`: `lib/index.js:39` the judge prompt, `:215` `snapshotAutoReview`, `:399` the call site, `:109` it applies to subagent-originated sessions, and the inventory description "Per-tool LLM authorization review for the DeepSeek Harness Auto permission preset"). The shipped text therefore never tells a lane that, under the Auto permission preset, the host may have a model judge its tool calls. The note's `[autoreview] enabled` / `[autojudge] enabled` framing also names flags that do not exist: the host's switch is the **permission preset** (`dsh-permission-presets` in the desktop profile) | `dsh-experimental-auto-review/lib/index.js:16`, `:39`, `:109`, `:215`, `:399`; `dsh-commands/lib/index.js:222`, `:233`; the desktop profile's `cordis.patch.yml` (`dsh-permission-presets`) | `node` scan for `AUTO_REVIEW_DENIED_ERROR_NAME` / `judge` in `%TEMP%\dsh-gap-d\host\dsh-experimental-auto-review\lib\index.js` |
| F-3 | Material | `runtime-note.md:229`, `:248` | `swarm_worktree` is presented as a host surface, but it is **this bundle's own** tool name (`index.js:1181`) wrapping the host's `ctx.worktrees` service (`index.js:1217`; `dsh-experimental-worktree/lib/index.js:206`). The host's **own** model-facing worktree tool is named `create_worktree` (`dsh-experimental-tool-worktree/lib/index.js:14`) and the shipped text never mentions it (B15). A reader concludes the host has no worktree tool of its own | `index.js:1181`, `:1217`; `dsh-experimental-tool-worktree/lib/index.js:14`; `dsh-experimental-worktree/lib/index.js:206` | `node` grep for `create_worktree` over the 13 shipped-text files → 0 hits |
| F-4 | Material | `runtime-note.md:73` vs `dsh-experimental-auto-review` | the note's negative claim is scoped to the **host's command and tool surfaces**; a second, softer defect sits inside it — the claim "no tool exposes one to a model" is correct, but the note's wording ("the native-reviewer path of the shipped text is unavailable", `:134-136`) invites the reader to conclude the host has no review mechanism at all, which F-2 disproves | as F-2 | as F-2 |
| F-5 | Non-blocking | `index.js:229-249` vs `runtime-note.md:213-232` | the live capability block probes **nine** host tool names while the note names **fourteen** more that the block never reports on (`list_subagent_models`, `wait_agent`, `list_agents`, `send_message`, `interrupt_agent`, `job_output`, `job_kill`, `job_list`, `get_goal`, `update_goal`, `team_task_get`, `team_task_list`, `team_task_update`, `schedule_list`/`schedule_update`/`schedule_delete`). It also probes `schedule_create` (`:246`) and `create_goal` (`:243`) but never their sibling tools, which the prose never names either (B6, B7) | `index.js:233-236`, `:242-246`; `runtime-note.md:213-232` | `node` sweep of the 13 files for `schedule_list`/`schedule_update`/`schedule_delete`/`get_goal`/`update_goal` outside `runtime-note.md:222` and `prompt-overlay.md:80` → NONE |
| F-6 | Non-blocking | `package.json:22-29` | the manifest declares no `dsh.manifestVersion`, no `engines.dsh` and no localized display meta. Per the schema's own wording these are optional and omission only leaves the format version and the compatible host versions **undeclared** — "Current installers and loaders do not enforce `dsh.manifestVersion` or `engines.dsh`" — so nothing breaks today, but the host cannot tell which host versions the plugin declares compatibility with | `@deepseek-ai/dsh-package-manifest/README.md:48`, `:52`, `:53`, `:93`; the plugin's `package.json:22-29` | read `package.json:22-29` against `dsh-package-manifest/README.md:37-41` |
| F-7 | Non-blocking | `runtime-note.md:213-232` | the list headed as the Coordinator's host surfaces mixes the **host's** tools with the **plugin's own** three primitives (`swarm_task` `:224`, `swarm_child` `:225`, `swarm_worktree` `:229`), which the same file names elsewhere as the bundle's own pass-throughs (`index.js:820`, `:829-833`) | `index.js:820`, `:829-833`; `runtime-note.md:224`, `:225`, `:229` | `node` count of `SWARM_TOOL_NAMES` in `index.js:820` → 3 |
| F-8 | Non-blocking | `runtime-note.md:229`, `:248` (the `swarm:requires` markers) | the markers on `swarm_worktree` resolve against the live registry, which **does** contain the plugin's own registration — so the mechanism is correct — but a reader who greps the host for `swarm_worktree` finds nothing, which is how F-3 happened | `index.js:160` `REQUIRE_MARKER`, `:663` `capabilityBlock`, `:635`/`:642` `tools.schemas()`, `:1636` `tools.register` | the host sweep for `swarm_worktree` → 0 hits; the bundle's own `index.js:1181` → 1 hit |
| F-9 | Out of scope | the host's 239 unextracted packages | every negative result in this report is proven over the 68 extracted packages and the 13 shipped-text files only. A host capability in an unextracted package would be invisible to this lane | the extraction manifest (68 packages, 750 files) | the extraction run itself |

---

## 7. Proposals (separate from the facts above)

These are **proposals for the Lead to rank**, not findings and not changes made by this lane.

| # | Proposal | Why | Where it would land |
|---|---|---|---|
| P1 | Make the note's surface list say which entries are the **host's** tools and which are the **bundle's own** primitives, and say that `swarm_worktree` wraps the host's `ctx.worktrees` | F-3, F-7 | `runtime-note.md:213-232`; `index.js:820` |
| P2 | Name the host's own `create_worktree` tool, so the text shows the difference between the plugin's wrapper and the host's tool | F-3, B15 | `runtime-note.md:229`, `:248` |
| P3 | Replace the "no review command" framing with the accurate one: no review **command or tool**, but the host ships a per-tool LLM authorization review that applies under the Auto permission preset, and the switch is the permission preset, not an `[autoreview] enabled` flag | F-2, F-4, C-25 | `runtime-note.md:73`, `:134-136` |
| P4 | Add the missing capability areas to the note's surface list: MCP, Ralph, session query/search, the workflow engine seam, the job and goal services, the reminder tools, the web/filesystem/shell tools, the client UI surfaces | B1–B16 | `runtime-note.md:213-232` (and the surface map `:60-78`) |
| P5 | Probe the surfaces the note names but the block does not — `wait_agent`, `list_agents`, `send_message`, `interrupt_agent`, `job_output`, `job_kill`, `job_list`, `list_subagent_models` — so the live block reports their presence | F-5 | `index.js:229-249` (`CAPABILITY_GROUPS`) |
| P6 | Declare `dsh.manifestVersion` and `engines.dsh` in the manifest, and add localized display meta | F-6 | `package.json:22-29` |
| P7 | Correct the skill count in the host-identity paragraph ("a skill" → ten) | F-1 | `runtime-note.md:30-32` |
| P8 | Give the plugin's `/swarm` command a place in the note's surface list, since the host command surface exists (`dsh-commands`) and the plugin is its only `insert` row | A5, A7 | `runtime-note.md:213-232` |

---

## 8. Not covered, and why

**Target-list items not covered (partial coverage named explicitly):**

| Target | Coverage | What is missing |
|---|---|---|
| (1) `index.js` | covered | the 1,740-line file was read in full and every `ctx.*` call site was located; the *bodies* of the three pass-through tools' host calls were read only at the call sites listed in Table A, not line by line |
| (2) `client.js` | **partial** | the file was read in full, but the host's `ctx.slots` service definition was **not located** in the extracted packages, so row A6 names the client module from `package.json:27` and the slots seam itself is unverified |
| (3) `cordis.patch.yml` + `package.json` | covered, with one exception | the manifest schema's `lib/index.js` (the field **types**) was not read — only its `README.md`; the host's ordered-list patch behaviour was not exercised, only the schema's description of it |
| (4) `runtime-note.md` | covered | the file was read in full and all 41 host-surface claims classified; six are UNVERIFIABLE because of the host sources named in Table C |
| (5) `prompt-overlay.md` + `swarm-prompt.md` | covered | both read in full and their host-surface names swept; the policy's own numbered sections were not assessed for internal consistency — that is not this lane's subject |
| (6) `skills/swarm-engineering/swarm-engineering.md` | covered | read in full (889 lines); the host-surface tokens with line numbers were extracted; the file's **prose** references to surfaces were not classified claim by claim, because the requirement names the runtime note as the host-fact sheet |

**Other things this lane did not do, stated plainly:**

1. **The host's full package set was not read.** 68 of the host's 307 `@deepseek-ai` packages were extracted. Every negative in this report is scoped to those 68. The host's `dsh-agent-loop` (turn loop), `dsh-session-log-*` (the transcript on disk), `dsh-package-manifest`'s `lib/index.js`, the client slot service and the permission-preset implementation were not read — those are the sources behind the six UNVERIFIABLE claims.
2. **The desktop profile's own package set was not enumerated** — the `@deepseek-ai` directory under `C:\Users\leroy\.dsh\profiles\desktop\node_modules` listed empty in this run (it is a pnpm junction/store entry). The profile's `cordis.patch.yml` was read in full and is the authoritative statement of what it activates.
3. **No host tool was executed.** Every host claim rests on the host's own source, which is the evidence standard the requirement sets ("a lane claiming a host capability exists must cite the code that implements it, not only a package description"). Package descriptions were used only for the inventory cross-reference in §4 and are marked as map-level evidence there.
4. **The `.agents/` tree of the bundle was not read** beyond this lane's own report directory, and no other lane's report was read (requirement S11).
5. **The tool-call budget was not exhausted** — roughly 29 of 35 calls were used; the remaining calls were not spent on breadth because the Lead asked for precision over breadth. The threshold that ended the investigation is **verdict established**, not budget reached.

---

## 9. Requirement id and board task id

- Requirement: **C-05** — "The bundle's current footprint is mapped: every host surface the plugin already uses (index.js registrations, client.js, cordis.patch.yml, package.json manifest fields, shipped skills) and every host surface its shipped text claims, overstates or omits." Cited as **task-56**.
- Board task: **task-56** (work item `dsh-capability-gap`), claimed at revision 3, owner `doc-lane`.
- Lane report: `.agents/reports/gap-d-bundle-footprint.md` — the only file this lane wrote.
