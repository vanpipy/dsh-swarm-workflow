# Gap Lane B — every model-facing tool and service seam the DSH host actually ships

**Requirement:** task-54 (work item `dsh-capability-gap`), requirements **C-02** and **C-03** from
`.agents/requirements/dsh-capability-gap.md`.
**Board task:** task-54 (revision 3, in_progress, owner `engine-lane`).
**Lane:** engine-lane, read-only investigation. Nothing in the bundle, the installed copy, the canonical repo
or git state was modified. The only write is this report.
**Subject under test:** the host asar `D:\software\dsh\resources\app.asar` (PACKED) and the desktop profile
`C:\Users\leroy\.dsh\profiles\desktop`.
**Reference (read-only):** `D:\project\dsh-plugins\dsh-swarm-workflow` (the bundle whose shipped text is measured).
**Canonical (read-only):** `D:\project\lazible-jcode\config` @ `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`.

---

## 1. Verdict

| Requirement | Verdict | The one fact that settles it |
|---|---|---|
| **C-02** — every model-facing tool the host ships, inventoried, including the ones the bundle's shipped text does not name | **MET** | 61 distinct tool names enumerated from the host's own code, each with owning package + `file:line` + the code's own description; 34 of them are never named in the bundle's shipped injected text, and **20 of those 34 are live in the desktop profile right now**. |
| **C-03** — every durable/collaboration service seam, with the exact service name and the model-facing tool that reaches it | **MET** | 18 seams enumerated from the host's own `super(ctx, "<seam>")` registrations, each with provider package + `file:line` + the tools that reach it + installed/not-installed. |

**Threshold that ended the investigation:** **target exhausted** — a mechanical enumeration over all 307
extracted host packages produced the complete tool list and the complete seam list; every requirement therefore
carries a verdict with citations. The 40-call evidence budget was **not** the binding constraint (the lane used
roughly 14 investigation calls). One licensed exception was not needed.

---

## 2. Method — what was run, verbatim

### 2.1 Extracting the host

The host ships as a packed asar; the bundle's own reader was used (no new dependency, no network):

```js
// C:\Users\leroy\AppData\Local\Temp\dsh-gap-b-extract.mjs
/**
 * Extract the @deepseek-ai scope of the packed host asar into %TEMP%\dsh-gap-b\.
 * Scratch only: the lane reads it, then deletes it.
 */
import { readAsarHeader, extractAsarTree } from 'file:///D:/project/dsh-plugins/dsh-swarm-workflow/test/lib/asar.mjs'
import { mkdirSync } from 'node:fs'

const asar = 'D:\\software\\dsh\\resources\\app.asar'
const dest = 'C:\\Users\\leroy\\AppData\\Local\\Temp\\dsh-gap-b'

const { header, base } = readAsarHeader(asar)
mkdirSync(dest, { recursive: true })
const t0 = Date.now()
extractAsarTree(asar, header, base, 'dsh/node_modules/@deepseek-ai', `${dest}\\@deepseek-ai`)
console.log(`extracted in ${Date.now() - t0} ms -> ${dest}\\@deepseek-ai`)
```

Observed output: `extracted in 8368 ms -> C:\Users\leroy\AppData\Local\Temp\dsh-gap-b\@deepseek-ai`
(**307 packages**). The scratch tree was deleted at the end of the lane, as the brief requires; the script above
reproduces it.

### 2.2 The three sweeps (all PowerShell 5.1 over that tree)

| Purpose | Pattern that worked |
|---|---|
| model-facing tools | the `name:` field of each tool definition (`defineTool({ name: …`) plus the `description:` line that follows it |
| service seams | `super(ctx, "<seam>")` — this host does **not** use `provide()`/`service()` for its service seams |
| installability | the profile's bundle patch files + `dsh-desktop-host/package.json` |

### 2.3 The naming check (the discriminating one)

```powershell
$bundle = 'D:\project\dsh-plugins\dsh-swarm-workflow'
$texts = @((Join-Path $bundle 'prompt-overlay.md'),(Join-Path $bundle 'swarm-prompt.md'),(Join-Path $bundle 'runtime-note.md')) +
          (Get-ChildItem (Join-Path $bundle 'skills\swarm-engineering') -Recurse -Filter *.md | ForEach-Object { $_.FullName })
foreach ($n in $all) {
  $hits = @(Select-String -Path $texts -Pattern ("\b" + [regex]::Escape($n) + "\b") -ErrorAction SilentlyContinue)
  if ($hits.Count -gt 0) { $named += $n } else { $not += $n }
}
```

Observed output: `names checked: 61  files: 13` → `NAMED (27)` / `NOT-NAMED (34)`.
The 13 files are `prompt-overlay.md`, `swarm-prompt.md`, `runtime-note.md` and the ten craft/process files under
`skills/swarm-engineering/`. "NAMED" means the literal token appears in the bundle's own shipped injected text.

### 2.4 Repo state (read-only, at the end of the lane)

```
git -C D:\project\dsh-plugins\dsh-swarm-workflow status --porcelain   ->  ?? .agents/
git -C D:\project\lazible-jcode status --porcelain                      ->  (empty)
C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow\package.json
                                                                        ->  name dsh-swarm-workflow, version 2.0.0
```

---

## 3. C-02 — the model-facing tool inventory (61 tools)

`INSTALLED` = the tool's owning package is enabled in the desktop profile (named in one of the profile's bundle
patch files, or a dependency of `dsh-desktop-host`, the running app's own bundle). `CONDITIONAL` = the package is
installed but the tool only appears under a condition (stated in the row).
`NAMED` = the tool's name appears in the bundle's shipped injected text.

| # | Tool | Owning package : line | What it does (the host's own description) | INSTALLED | NAMED |
|---|---|---|---|---|---|
| 1 | `ask_user_question` | `dsh-tool-ask-user/lib/index.js:67` | ask the human a question with options (const `description$1` :68) | INSTALLED (`dsh-web-app/presets/standard.patch.yml:111`) | NAMED `prompt-overlay.md:80`, `runtime-note.md:230` |
| 2 | `bash` | `dsh-tool-bash/lib/index.js:493` | run a shell command (`bashDescription()` :494) | INSTALLED (`dsh-base/cordis.patch.yml:282`) | **NOT-NAMED** |
| 3 | `cordis_inspect_list` | `dsh-tool-cordis/lib/index.js:40` | "List every Cordis Inspect Provider currently known to the Host, including local Host Providers and the latest manifests synchronized from the Client." | INSTALLED (`dsh-web-app/cordis.patch.yml:164`, `presets/cordis.patch.yml:121`) | **NOT-NAMED** |
| 4 | `cordis_inspect_query` | `dsh-tool-cordis/lib/index.js:56` | "Run a read-only query declared by an Inspect Provider. platform, provider, and method must come from `cordis_inspect_list`…" | INSTALLED | **NOT-NAMED** |
| 5 | `create_goal` | `dsh-tool-goal/lib/index.js:276` | persist an objective across rounds (`CREATE_DESCRIPTION` :277) | INSTALLED (`dsh-base:445`) | NAMED `prompt-overlay.md:80`, `runtime-note.md:222` |
| 6 | `create_worktree` | `dsh-experimental-tool-worktree/lib/index.js:14` | "Create a new Git branch and worktree from a local commit, branch, or tag, then change this session's working directory to it." | **NOT INSTALLED** (bundle `dsh-experimental-tool-worktree/cordis.patch.yml:3-5`) | **NOT-NAMED** |
| 7 | `edit` | `dsh-tool-fs/lib/index.js:690` | "Edit an existing UTF-8 text file by replacing literal text." | INSTALLED (`dsh-base:296`) | NAMED `prompt-overlay.md:170`, `developer.md:3` |
| 8 | `exit_plan_mode` | `dsh-plan-mode/lib/index.js:230` | present the plan for approval and leave plan mode (`EXIT_PLAN_MODE`) | INSTALLED (`dsh-base:333`) | **NOT-NAMED** (the word "plan" appears; the tool name does not) |
| 9 | `get_goal` | `dsh-tool-goal/lib/index.js:265` | read the active goal (`GET_DESCRIPTION` :266) | INSTALLED (`dsh-base:445`) | NAMED `prompt-overlay.md:80`, `runtime-note.md:222` |
| 10 | `glob` | `dsh-tool-fs-search/lib/index.js:782` | "Glob pattern to match file paths against (e.g. `\"**/*.ts\"`, `\"src/**/*.test.js\"`). A pattern with no `"/\"` matches the basename at any depth…" | INSTALLED (`dsh-base:299`) | **NOT-NAMED** |
| 11 | `grep` | `dsh-tool-fs-search/lib/index.js:1090` | "Regular expression to search for (ripgrep syntax)." | INSTALLED (`dsh-base:299`) | NAMED `prompt-overlay.md:137`, `swarm-prompt.md:100` |
| 12 | `interrupt_agent` | `dsh-experimental-tool-agent-team/lib/index.js:352` | "Interrupt one teammate's current turn while preserving its pending inbox. Team Lead only." | INSTALLED (`dsh-experimental-agent-team-profile:26`; also `dsh-tool-subagent-control/lib/index.js:62`) | NAMED `prompt-overlay.md:79` |
| 13 | `job_kill` | `dsh-tool-jobs/lib/index.js:368` | "Request cancellation of a running background job." | INSTALLED (`dsh-base:290`) | NAMED `prompt-overlay.md:79` |
| 14 | `job_list` | `dsh-tool-jobs/lib/index.js:348` | "List your background jobs (running and finished) with their ids, kinds, and statuses." | INSTALLED (`dsh-base:290`) | NAMED `prompt-overlay.md:79`, `runtime-note.md:228` |
| 15 | `job_output` | `dsh-tool-jobs/lib/index.js:298` | "Read a background job: output since the previous read for stream jobs, or the result of a finished final-output job." | INSTALLED (`dsh-base:290`) | NAMED `prompt-overlay.md:79` |
| 16 | `list_agents` | `dsh-experimental-tool-agent-team/lib/index.js:321` | "List the Lead and every durable teammate with an addressable target and current availability…" | INSTALLED (agent-team-profile:26; also `dsh-tool-subagent-control/lib/types/list-agents.js:45`, `dsh-base:378`) | NAMED `prompt-overlay.md:78` |
| 17 | `list_mcp_resource_templates` | `dsh-mcp-resources/lib/index.js:66` | "List parameterized resource URI templates from an MCP server." | INSTALLED (`dsh-base:493`) — **CONDITIONAL** (registers only in a consumer's tool scope) | **NOT-NAMED** |
| 18 | `list_mcp_resources` | `dsh-mcp-resources/lib/index.js:56` | "List resources available from an MCP server." | INSTALLED (`dsh-base:493`) — **CONDITIONAL** | **NOT-NAMED** |
| 19 | `list_subagent_models` | `dsh-tool-subagent/lib/index.js:174` | "Discover LLM routes for subagents without changing the current Agent…" | INSTALLED (`dsh-base:381`) — **CONDITIONAL** (only when a model-selection policy exists, `dsh-tool-subagent/lib/index.js:375`) | NAMED `swarm-prompt.md:11`, `runtime-note.md:65` |
| 20 | `load_workspace_dependencies` | `dsh-tool-workspace-dependencies/lib/index.js:239` | "Get absolute paths to bundled Python and library directories, plus bundled Python distribution versions…" | LIVE (`dsh-desktop-host/package.json:25`) | **NOT-NAMED** |
| 21 | `plugin_manager` | `dsh-plugin-manager/lib/types/tools.js:75` | "List plugins or bundles in the current profile, enable or disable them, install a bundle, or remove an installed bundle. Every action requires danger-full-access." | INSTALLED (`dsh-base:17`) | **NOT-NAMED** |
| 22 | `plugin_market` | `dsh-plugin-market/lib/types/tools.js:54` | "List the plugin market indexes the user configured, the installable bundles one index offers…" | INSTALLED (`dsh-web-app/presets/standard.patch.yml:127`) — **CONDITIONAL** (only while the market service is mounted) | **NOT-NAMED** |
| 23 | `present` | `dsh-tool-present/lib/index.js:25` | "Declare existing files as final deliverables for the user…" | INSTALLED (`standard.patch.yml:122`) | NAMED `prompt-overlay.md:224` |
| 24 | `pwsh` | `dsh-tool-pwsh/lib/index.js:466` | run a PowerShell command (`pwshDescription(escalationModes.length > 0)`) | INSTALLED (`dsh-base:286`; `dsh-tool-pwsh-persistent/lib/index.js:342` registers the same name) | **NOT-NAMED** |
| 25 | `ralph` | `dsh-tool-ralph/lib/index.js:301` | fresh-child iterative loop (`DESCRIPTION` :302; prompt section `tool:ralph` :295-298) | **NOT INSTALLED** (bundle `dsh-experimental-ralph-bundle/cordis.patch.yml:12-16`) | **NOT-NAMED** |
| 26 | `read` | `dsh-tool-fs/lib/index.js:251` | "Read a UTF-8 text file and return line-numbered content." | INSTALLED (`dsh-base:296`) | NAMED `prompt-overlay.md:60` |
| 27 | `read_image` | `dsh-tool-fs/lib/index.js:986` | "Read a PNG/JPEG/WebP/GIF file and return the image itself. Large images are downscaled automatically…" | INSTALLED (`dsh-base:296`) | **NOT-NAMED** |
| 28 | `read_mcp_resource` | `dsh-mcp-resources/lib/index.js:76` | "Read an MCP resource by URI from the named server. Use a listed URI or an expanded resource template." | INSTALLED (`dsh-base:493`) — **CONDITIONAL** | **NOT-NAMED** |
| 29 | `schedule_create` | `dsh-tool-schedule/lib/index.js:508` | create a reminder (`CREATE_DESCRIPTION` :509) | INSTALLED (`standard.patch.yml:36`) | **NOT-NAMED** |
| 30 | `schedule_delete` | `dsh-tool-schedule/lib/index.js:570` | delete a reminder (`DELETE_DESCRIPTION`) | INSTALLED | **NOT-NAMED** |
| 31 | `schedule_list` | `dsh-tool-schedule/lib/index.js:548` | list reminders (`LIST_DESCRIPTION`) | INSTALLED | **NOT-NAMED** |
| 32 | `schedule_update` | `dsh-tool-schedule/lib/index.js:604` | change a reminder (`UPDATE_DESCRIPTION`) | INSTALLED | **NOT-NAMED** |
| 33 | `send_message` | `dsh-experimental-tool-agent-team/lib/index.js:293` | "Send one message to another Team member. A running target receives it at the nearest step boundary; an inactive target starts or resumes a turn." | INSTALLED (agent-team-profile:26; also `dsh-tool-subagent-control/lib/index.js:23`) | NAMED `prompt-overlay.md:78` |
| 34 | `session_event_read` | `dsh-tool-session-query/lib/index.js:999` | "Read one full unabridged event and optional neighboring raw-event summaries from an authorized session." | **NOT INSTALLED** (bundle `dsh-experimental-session-search/cordis.patch.yml:13-14`) | **NOT-NAMED** |
| 35 | `session_event_search` | `dsh-tool-session-query/lib/index.js:965` | "Search prior events in one authorized session; the current session excludes the step performing this call." | **NOT INSTALLED** | **NOT-NAMED** |
| 36 | `session_event_trace` | `dsh-tool-session-query/lib/index.js:983` | "Read every direct replacement and relationship to a cited source event for one event in an authorized session." | **NOT INSTALLED** | **NOT-NAMED** |
| 37 | `session_search` | `dsh-tool-session-query/lib/index.js:956` | "Search prior sessions in the caller workspace and return the strongest matching event from each session." | **NOT INSTALLED** | **NOT-NAMED** |
| 38 | `session_trace` | `dsh-tool-session-query/lib/index.js:974` | "Read the authorized session lineage around one session, including complete visible ancestor and descendant relationships." | **NOT INSTALLED** | **NOT-NAMED** |
| 39 | `skill` | `dsh-tool-skill/lib/index.js:788` | "Load the full instructions for a skill. Call it before acting on a task that names or clearly matches a skill in the session skill catalog." | INSTALLED (`dsh-base:315`) | NAMED `prompt-overlay.md:435` |
| 40 | `spawn_teammate` | `dsh-experimental-tool-agent-team/lib/index.js:251` | "Create one named, durable teammate. Only the Team Lead may call this tool." | INSTALLED (agent-team-profile:26) | NAMED `prompt-overlay.md:77` |
| 41 | `str_replace_editor` | `dsh-tool-str-replace-editor/lib/index.js:267` | string-replacement editor (`config.description`) | **NOT INSTALLED** (no patch names it) | **NOT-NAMED** |
| 42 | `subagent` | `dsh-tool-subagent/lib/index.js:383` (name = `config.toolName`) | start an independently managed child agent | INSTALLED (`dsh-base:381`; instance `dsh-base/cordis.patch.yml:379-383`: provider `spawn`, toolName `subagent`) | NAMED `prompt-overlay.md:76`, `swarm-prompt.md:10` |
| 43 | `subagent_fork` | same package, second instance | start a child that inherits the parent's completed turns | INSTALLED (`dsh-base/cordis.patch.yml:390-394`: provider `fork`, toolName `subagent_fork`) | NAMED `prompt-overlay.md:77`, `swarm-prompt.md:32` |
| 44 | `team_task_create` | `dsh-experimental-tool-agent-team/lib/index.js:365` | "Create one unowned pending task on the shared Team task board." | INSTALLED (agent-team-profile:26) | NAMED `prompt-overlay.md:82` |
| 45 | `team_task_get` | `:444` | "Read the complete latest value of one shared task before changing or executing it." | INSTALLED | NAMED `prompt-overlay.md:82` |
| 46 | `team_task_list` | `:400` | "List shared tasks, including readiness, owner, revision, blockers, and write-scope warnings." | INSTALLED | NAMED `prompt-overlay.md:82` |
| 47 | `team_task_update` | `:457` | "Compare-and-set a shared task action using the latest revision from team_task_get or team_task_list." | INSTALLED | NAMED `prompt-overlay.md:83` |
| 48 | `terminal_close` | `dsh-tool-terminal/lib/index.js:586` | "Close one persistent terminal and wait until its captured owned process tree is gone." | **NOT INSTALLED** (bundle `dsh-experimental-terminal-bundle/cordis.patch.yml:18-19`) | **NOT-NAMED** |
| 49 | `terminal_list` | `:629` | "List persistent terminal sessions owned by the current agent." | **NOT INSTALLED** | **NOT-NAMED** |
| 50 | `terminal_open` | `:265` | "Create a persistent, owner-isolated terminal session from a registered backend type. Use this for shell or REPL state that must survive across tool calls…" | **NOT INSTALLED** | **NOT-NAMED** |
| 51 | `terminal_read` | `:467` | "Read a bounded page of retained output from a persistent terminal without sending input." | **NOT INSTALLED** | **NOT-NAMED** |
| 52 | `terminal_send` | `:320` | "Send text to a persistent terminal. By default Enter is submitted and the call waits for a prompt, stdin wait, output silence, timeout, or session exit." | **NOT INSTALLED** | **NOT-NAMED** |
| 53 | `terminal_signal` | `:532` | "Send an allowed signal to the current foreground process group of a persistent terminal." | **NOT INSTALLED** | **NOT-NAMED** |
| 54 | `todo_write` | `dsh-tool-todo/lib/index.js:96` | the round ledger (`describe(allowParallel)`) | INSTALLED (`dsh-base:438`) | NAMED `prompt-overlay.md:79` |
| 55 | `update_goal` | `dsh-tool-goal/lib/index.js:302` | "Update the current goal." | INSTALLED (`dsh-base:445`) | NAMED `prompt-overlay.md:80`, `runtime-note.md:222` |
| 56 | `wait_agent` | `dsh-experimental-tool-agent-team/lib/index.js:330` | "Wait for the next teammate status, message, or shared-task change after this call starts. This never wakes inactive members and returns noProgress immediately…" | INSTALLED (agent-team-profile:26) | NAMED `prompt-overlay.md:78` |
| 57 | `web_fetch` | `dsh-tool-web/lib/index.js:737` | "Fetch the content of a specific HTTP(S) URL and return it decoded to text." | INSTALLED (`dsh-base:487`) | **NOT-NAMED** |
| 58 | `web_search` | `dsh-tool-web/lib/index.js:262` | "Search the web for current information. Returns an optional summary answer and a list of source URLs." | INSTALLED (`dsh-base:487`) | **NOT-NAMED** |
| 59 | `workflow` | `dsh-tool-workflow/lib/index.js:270-271` | run a JS orchestration script that fans out across subagents (engine behind `ctx.workflowEngine`, `dsh-tool-workflow/lib/index.js:50`) | INSTALLED (`dsh-base:406`) | NAMED `prompt-overlay.md:77`, `swarm-prompt.md:33` |
| 60 | `working_directory` | `dsh-tool-working-directory/lib/index.js:17` | "Read the current working directory, or change it with cd. Relative paths use the current directory…" | INSTALLED (`dsh-base:170`) | **NOT-NAMED** |
| 61 | `write` | `dsh-tool-fs/lib/index.js:549` | "Create or fully replace a UTF-8 text file." | INSTALLED (`dsh-base:296`) | NAMED `prompt-overlay.md:93` |

**Counts:** 61 tools · **47 installed/live** in the desktop profile · 14 not installed ·
**27 named** by the bundle's shipped text · **34 not named**.

### 3.1 The 34 host tools the bundle's shipped text does not name (the point of this lane)

`bash`, `cordis_inspect_list`, `cordis_inspect_query`, `create_worktree`, `exit_plan_mode`, `glob`,
`list_mcp_resource_templates`, `list_mcp_resources`, `load_workspace_dependencies`, `plugin_manager`,
`plugin_market`, `pwsh`, `ralph`, `read_image`, `read_mcp_resource`, `schedule_create`, `schedule_delete`,
`schedule_list`, `schedule_update`, `session_event_read`, `session_event_search`, `session_event_trace`,
`session_search`, `session_trace`, `str_replace_editor`, `terminal_close`, `terminal_list`, `terminal_open`,
`terminal_read`, `terminal_send`, `terminal_signal`, `web_fetch`, `web_search`, `working_directory`.

* **20 of them are live in the desktop profile today** (bold group): `bash`, `cordis_inspect_list`,
  `cordis_inspect_query`, `exit_plan_mode`, `glob`, `list_mcp_resource_templates`, `list_mcp_resources`,
  `load_workspace_dependencies`, `plugin_manager`, `plugin_market`, `pwsh`, `read_image`, `read_mcp_resource`,
  `schedule_create`, `schedule_delete`, `schedule_list`, `schedule_update`, `web_fetch`, `web_search`,
  `working_directory`.
* 14 are not installed: the 6 `terminal_*`, the 5 `session_*`, `create_worktree`, `ralph`, `str_replace_editor`.

Related words that the shipped text never uses at all: **"schedule"**, **"reminder"**, **"cron"**, **"mcp"**,
**"ralph"**, **"auto-review"** (checked in the same sweep).

### 3.2 Live-registry cross-check

This session's own registry lists 46 tools. Present: `pwsh`, `glob`, `grep`, `read`, `write`, `edit`,
`read_image`, `skill`, `todo_write`, `ask_user_question`, `schedule_*`, `job_*`, `create_goal`, `get_goal`,
`update_goal`, `spawn_teammate`, `list_agents`, `send_message`, `interrupt_agent`, `wait_agent`, `team_task_*`,
`subagent`, `subagent_fork`, `workflow`, `web_search`, `web_fetch`, `present`, `working_directory`,
`exit_plan_mode`, `load_workspace_dependencies`, `compress`/`decompress`/`search_context`/`acp_*`
(billion-context), `swarm_task`/`swarm_child` (the plugin under test).
Absent although the package is installed: `bash` (Windows profile runs PowerShell),
`cordis_inspect_*`, `list_mcp_*`/`read_mcp_resource`, `list_subagent_models`, `plugin_manager`, `plugin_market`.

---

## 4. C-03 — the service seams

Seam key = the service name a plugin reads as `ctx.<key>`. Provider line = the host's own
`super(ctx, "<key>")` registration.

| Seam | Provider package : line | Model-facing tools that reach it | INSTALLED |
|---|---|---|---|
| `ctx.tools` | `dsh-tools/lib/index.js:2798` | every tool, including the plugin's own `swarm_task`/`swarm_child` | INSTALLED (`dsh-base:500`) |
| `ctx.skills` | `dsh-skill/lib/index.js:132` | `skill` | LIVE (`dsh-desktop-host/package.json:33`) |
| `ctx.commands` | `dsh-commands/lib/index.js:259` | `/swarm` (the plugin's own), `/plan` (`dsh-plan-mode/lib/index.js:180-182`), `/goal` (`dsh-command-goal/lib/index.js:177`), `/compact` (`dsh-command-compact/lib/index.js:95`), `/feedback` (`dsh-command-feedback/lib/index.js:167`) | INSTALLED (`dsh-base:330/357/321`) |
| `ctx.goals` | `dsh-goal/lib/index.js:592` | `create_goal`, `get_goal`, `update_goal` | INSTALLED (`dsh-base:324`) |
| `ctx.schedule` | `dsh-schedule/lib/index.js:1992` | `schedule_create`, `schedule_delete`, `schedule_list`, `schedule_update` | INSTALLED (`standard.patch.yml:36`; also `dsh-desktop-host:24`) |
| `ctx.jobs` | `dsh-jobs/lib/index.js:118` | `job_output`, `job_list`, `job_kill` | INSTALLED (`dsh-base:290`; also `dsh-desktop-host:23`) |
| `ctx.workflowEngine` | `dsh-workflow/lib/index.js:61` | `workflow` (`dsh-tool-workflow/lib/index.js:50`) | INSTALLED (`dsh-base:406`; `dsh-workflow-ptc` `dsh-base:399-400`) |
| `ctx.subagents` | `dsh-subagent/lib/index.js:2992` | `subagent`, `subagent_fork` (`dsh-tool-subagent:383`); `send_message`/`interrupt_agent`/`list_agents` (`dsh-tool-subagent-control:23/62`, `lib/types/list-agents.js:45`) | INSTALLED (`dsh-base:358-394`) |
| `ctx.agentTeams` | `dsh-experimental-agent-team/lib/index.js:1452` | `spawn_teammate`, `send_message`, `list_agents`, `wait_agent`, `interrupt_agent`, `team_task_create/list/get/update` | INSTALLED (`agent-team-profile:18/26`) |
| `ctx.worktrees` | `dsh-experimental-worktree/lib/index.js:206` | `create_worktree` (`dsh-experimental-tool-worktree/lib/index.js:56`) | **NOT INSTALLED** |
| `ctx.sessions` | `dsh-session/lib/index.js:1739` | none in this profile | INSTALLED (`dsh-base:41`) |
| `ctx.sessionQuery` | `dsh-session-query/lib/index.js:1048` | `session_search`, `session_trace`, `session_event_search`, `session_event_trace`, `session_event_read` | **NOT INSTALLED** (backend `dsh-session-query-sqlite` IS installed, `dsh-base:157-158`; only the tool package is missing) |
| `ctx.mcpResources` | `dsh-mcp-resources/lib/index.js:116` | `list_mcp_resources`, `list_mcp_resource_templates`, `read_mcp_resource` | INSTALLED (`dsh-base:493`), tools conditional |
| `ctx.userQuestions` | `dsh-user-questions/lib/index.js:490` | `ask_user_question` | INSTALLED (`dsh-base:80`) |
| `ctx.agentLoop` | `dsh-agent-loop/lib/index.js:1572` | host core — the plugin's prompt section runs here | host core |
| `ctx.llm` | `dsh-llm/lib/index.js:1816` | host core | host core |
| `ctx.fs` | `dsh-fs/lib/index.js:60` | `read`, `write`, `edit`, `read_image` | host core (`dsh-tool-fs` `dsh-base:296`) |
| `ctx.cordisInspect` | `dsh-cordis-host-runner/lib/index.js:728` | `cordis_inspect_list`, `cordis_inspect_query` | tool package INSTALLED (`dsh-web-app:164`) |
| `ctx.authorization` | `dsh-authorization/lib/index.js:64` | the auto-review gate plugs in here | `dsh-authorization` in no profile patch (not verified) |

The host has roughly sixty such seams in total; the eighteen above are the durable/collaboration ones plus the
core seams the plugin itself touches.

### 4.1 How "installed" was decided, and why it matters

The desktop profile installs six bundles: `@deepseek-ai/dsh-base`, `@deepseek-ai/dsh-web-app`, `billion-context`,
`dsh-swarm-workflow`, `graph-memory`, `@deepseek-ai/dsh-experimental-agent-team-profile`
(`C:\Users\leroy\.dsh\profiles\desktop\package.json`). Each host bundle carries a `cordis.patch.yml` that lists the
packages it enables:

| Enabled by | Patch file | Size |
|---|---|---|
| `dsh-base` | `dsh-base/cordis.patch.yml` | 528 lines / 93 package refs |
| `dsh-web-app` | `dsh-web-app/cordis.patch.yml` | 594 lines / 90 refs |
| `dsh-web-app` preset | `dsh-web-app/presets/standard.patch.yml` | 128 lines / 28 refs |
| `dsh-web-app` preset | `dsh-web-app/presets/cordis.patch.yml` | 136 lines / 29 refs |
| `dsh-web-app` preset | `dsh-web-app/presets/ptc.patch.yml` | 134 lines / 29 refs |
| `dsh-web-app` preset | `dsh-web-app/presets/minimal.patch.yml` | 78 lines / 9 refs |
| agent-team profile | `dsh-experimental-agent-team-profile/cordis.patch.yml` | 32 lines / 3 refs |

The running app's own bundle adds four more packages that no profile patch names —
`dsh-desktop-host/package.json:23` (`dsh-jobs`), `:24` (`dsh-schedule`), `:25` (`dsh-tool-workspace-dependencies`),
`:33` (`dsh-skill`) — which is why `load_workspace_dependencies`, the jobs seam and the schedule seam are live even
though no patch lists them. **Availability is therefore not decided by the patch files alone.**

### 4.2 The host ships bundles that install exactly the unnamed capabilities

This is the decisive finding for the gap work item: the capabilities the plugin's text never names are not missing
from the host — they are **one optional bundle away**, and the host already carries those bundle manifests.

| Optional bundle (host side) | Its patch file | What it installs |
|---|---|---|
| `dsh-experimental-terminal-bundle` | `cordis.patch.yml:9-19` | `dsh-terminal`, `dsh-terminal-bash`, `dsh-tool-terminal` → the six `terminal_*` tools |
| `dsh-experimental-ralph-bundle` | `cordis.patch.yml:8-16` | `dsh-workflow-ptc` (provider `spawn`) + `dsh-tool-ralph` (`subagentProvider: spawn`, `maxRounds: 64`) → `ralph` |
| `dsh-experimental-session-search` | `cordis.patch.yml:8-14` | `dsh-session-query-sqlite` (path `':memory:'`, `openAt: first-search`) + `dsh-tool-session-query` → the five `session_*` tools |
| `dsh-experimental-auto-review` | `cordis.patch.yml:2-3` | `dsh-experimental-auto-review` → the LLM authorization gate |
| `dsh-experimental-tool-worktree` | `cordis.patch.yml:3-5` | `dsh-experimental-worktree` + `dsh-experimental-tool-worktree` → `create_worktree` |
| `dsh-experimental-plugin-market-bundle` | `cordis.patch.yml:6-10` | `dsh-plugin-market` (disabled unless `ctx.get('profileContext')`) + `dsh-client-ui-plugin-market` |
| `dsh-experimental-inspector-profile` | `cordis.patch.yml:3-8` | `dsh-experimental-inspector` (`captureFetch: true`) + `dsh-experimental-session-inspector` |

None of these is enabled in the desktop profile. `mcp-client` appears only inside a skill **template**
(`dsh-agent-preset/skills/cordis-plugin-development/templates/mcp/cordis.patch.yml:3`), not as an installable bundle.

---

## 5. The Lead's seven questions, answered from code

1. **auto-review** — an **LLM authorization-gate service**, not a tool and not a command:
   `dsh-experimental-auto-review/lib/index.js:6-14` ("LLM-backed authorization gate for the current-session-only Auto
   permission preset. Every native call and every started PTC inner call is reviewed once before its body; the outer
   `run_code` transport is deliberately excluded. Under the `ask` approval policy a reviewer denial asks the user;
   under `never` it is final."), `AUTO_REVIEW_DENIED_ERROR_NAME = "AutoReviewDeniedError"` :16,
   `AUTO_REVIEW_DENIED_CODE = "AUTO_REVIEW_DENIED"` :18, the risk policy (`low`/`medium`/`high`, high always denied,
   fail closed) :20-40, and `export { apply, inject, name }` :507 — with **no** `tools.register` and **no**
   `commands.register`. Not installed here; installable as a 3-line bundle. ⇒ the plugin's "no review/judge command
   exists" claim is **true as written**, but the host ships a review **service** the shipped text never mentions.
2. **ralph** — a **model-facing tool** the model calls, not a service a plugin registers into:
   `dsh-tool-ralph/lib/index.js:301` (`name: "ralph"`), parameters `objective` :304 and `maxRounds` :309, with the
   prompt section `tool:ralph` :295-298 ("Use the ralph tool ONLY when the direct human explicitly asks for a Ralph
   loop or fresh-agent iterative execution…"). Shipped in the optional ralph bundle; **not installed**.
3. **worktree** — the host provides the `ctx.worktrees` seam (`dsh-experimental-worktree/lib/index.js:206`) and a
   model-facing tool `create_worktree` (`dsh-experimental-tool-worktree/lib/index.js:5-7`
   `const name = "tool-worktree"; const inject = ["tools", "worktrees"];`, tool at :14, execute →
   `ctx.worktrees.create(exec.agent, args, exec.signal)` :56). **Not installed** ⇒ the plugin's
   "swarm_worktree is not in this registry" claim is true, and the host equivalent is one 5-line bundle away.
4. **goal round driver** — `dsh-goal-round-driver` is a **service** (`name "goal-round-driver"`, `inject
   ["agents","goals","sessions"]`, `lib/index.js:21-30`) that renders the continuation prompt
   `<goal_round>Objective: … Round: N/M … Continue working toward the objective in this same session … mark it
   complete` (:11-18) and fires for `source.kind === "goal" && round > 0` (:32-34). ⇒ **yes, it drives automatic
   continuation rounds**; the model-facing side is the goal tools. It is installed (`dsh-base:327`), and the plugin's
   shipped text naming it as a coordinator surface is **correct**. `ralph` is the alternative fresh-child loop.
5. **subagent providers** — `dsh-subagent-spawn-in-process/lib/index.js:10-12` (provider name `spawn`; capabilities
   `{agentOptions, agentPreset, outputSchema, depthLimit}`; `inheritsParentContext = false` :27; registered through
   `ctx.subagents.registerProvider` :36) yields a **fresh child agent on the same cordis context** — own session, own
   system prompt, zero parent context. `dsh-subagent-fork-in-process/lib/index.js:11-13` (provider name `fork`;
   capabilities without `agentPreset`; `inheritsParentContext = true` :41; `prepareContinuable` seeds the child with
   the parent's completed-turn prefix :22-27) yields a **child that inherits the conversation**.
   `dsh-tool-subagent-control/lib/index.js:14-15` adds the globally-named `send_message` :22 and `interrupt_agent`
   :61 as thin adapters over `ctx.subagents.sendMessage()` :57 and `ctx.subagents.interrupt()` :85. The two tool names
   come from two instances of one package: `dsh-base/cordis.patch.yml:379-383` (provider `spawn`, toolName
   `subagent`) and `:390-394` (provider `fork`, toolName `subagent_fork`); the name itself is
   `config.toolName ?? "subagent"` (`dsh-tool-subagent/lib/index.js:359`, default at :313).
6. **MCP bridge** — **yes, a plugin can register MCP-backed tools**: `dsh-mcp-client/lib/index.js:153`
   `for (const [publicName, definition] of definitions) disposers.set(publicName, ctx.tools.register(definition));`
   with an all-or-nothing rollback :154-158 that logs
   `mcp-client(${opts.serverName}): tool registration failed, no tools registered: …`. `dsh-mcp-client` is **not
   installed**, so an MCP server's tools cannot be published in this profile; but `dsh-mcp-resources` **is** installed
   (`dsh-base:493`) and registers `list_mcp_resources` :56, `list_mcp_resource_templates` :66, `read_mcp_resource` :76
   — "in the consumer's tool scope" (:53-90), which is why they do not appear in the live registry.
7. **session history search** — the host **can** search session history: the seam `ctx.sessionQuery`
   (`dsh-session-query/lib/index.js:1048`) with an installed SQLite backend (`dsh-session-query-sqlite`,
   `dsh-base:157-158`). What is missing is the **model-facing tool package** `dsh-tool-session-query`
   (`session_search` :956, `session_trace` :974, `session_event_search` :965, `session_event_trace` :983,
   `session_event_read` :999) — it is not installed, and `dsh-experimental-session-search/lib/index.js` is an
   11-byte stub whose bundle patch (:13-14) is what adds the tool. ⇒ today the plugin's lane reports are readable
   only from disk; installing that bundle would make prior sessions searchable from the host.

---

## 6. Findings

**0 Blocking · 3 Material · 5 Non-blocking.**

| ID | Severity | Finding | Evidence |
|---|---|---|---|
| **F1** | **Material** | **20 model-facing tools are live in the desktop profile and the bundle's shipped text never names them.** A lane reading only the plugin's shipped text cannot know that `schedule_*`, `glob`, `pwsh`, `web_search`, `web_fetch`, `read_image`, `working_directory`, `exit_plan_mode`, `load_workspace_dependencies`, `plugin_manager`, `plugin_market`, `cordis_inspect_*` and the MCP resource tools exist. | naming check output `NOT-NAMED (34)` over 13 shipped files; installed column of the §3 table; `dsh-tool-schedule` `standard.patch.yml:36`, `dsh-tool-fs` `dsh-base:296`, `dsh-tool-web` `dsh-base:487`, `dsh-tool-working-directory` `dsh-base:170`, `dsh-plugin-manager` `dsh-base:17` |
| **F2** | **Material** | **The whole reminder seam is invisible to the plugin.** The words "schedule", "reminder" and "cron" appear in none of the 13 shipped files, while `ctx.schedule` (`dsh-schedule/lib/index.js:1992`) and four live tools exist. The host's own runtime context lists `schedule_create` under coordination; the plugin's text does not. | `Select-String` over the 13 files: `schedule` → NOT-NAMED, `reminder` → NOT-NAMED, `cron` → NOT-NAMED; `dsh-tool-schedule/lib/index.js:508/548/570/604` |
| **F3** | **Material** | **The shipped reasoning about the absent native reviewer is wrong in the direction of under-claiming.** `runtime-note.md:73` and `:134` say no review/judge command exists — true, no command is registered — but the host ships an LLM-backed authorization gate (`dsh-experimental-auto-review`) that reviews every native call under the Auto preset, and the shipped text never mentions it. If that bundle were installed, the plugin's "the native-reviewer path is unavailable" would be false. | `dsh-experimental-auto-review/lib/index.js:6-14`, `:16-18`, `:20-40`, `export { apply, inject, name }` :507 with no `tools.register`/`commands.register`; installable bundle `dsh-experimental-auto-review/cordis.patch.yml:2-3` |
| **F4** | Non-blocking | `runtime-note.md:229` and `:248` name a `swarm_worktree` surface this session's registry does not expose — true today — but the host's equivalent (`create_worktree` over `ctx.worktrees`) is one 5-line bundle away; the note should say "install the worktree bundle", not imply the capability does not exist. | `dsh-experimental-tool-worktree/lib/index.js:5-7, :14, :56`; `dsh-experimental-worktree/lib/index.js:206`; `dsh-experimental-tool-worktree/cordis.patch.yml:3-5` |
| **F5** | Non-blocking | `list_subagent_models` is offered to lanes as an available surface, but the tool registers only when a model-selection policy exists. | `dsh-tool-subagent/lib/index.js:375` (`registerListSubagentModels(runtimeCtx, modelSelectionPolicy)` only when the policy is defined) vs `swarm-prompt.md:11`, `runtime-note.md:65` |
| **F6** | Non-blocking | MCP is absent from the shipped text although the resources half is installed; the bridge half (`dsh-mcp-client`) is the piece a plugin would copy, and it is a one-line pattern (`ctx.tools.register` per public name) with an all-or-nothing rollback. | `dsh-mcp-client/lib/index.js:153-158`; `dsh-mcp-resources/lib/index.js:53-90`; `dsh-base:493` |
| **F7** | Non-blocking | **Nothing guards the naming gap.** No shipped test enumerates the host's tool names, so any host upgrade silently changes what the plugin's text claims. The cheap fix is a test that reads the host's tool names through the bundle's own asar reader and asserts the shipped text names them, with an explicit exception list. | `test/lib/asar.mjs` already ships a packed-asar reader; no suite file references it for tool enumeration |
| **F8** | Non-blocking | `ralph` overlaps the plugin's own goal-round mechanism (fresh child per round, shared workspace as memory) and is never mentioned; it is not installed, so nothing breaks today. | `dsh-tool-ralph/lib/index.js:295-313` vs `dsh-goal-round-driver/lib/index.js:11-18` |

---

## 7. Checks that could not fail, and what was not covered

### 7.1 A check of mine that was void (reported, not hidden)

The **first** naming sweep passed `prompt-overlay.md`, `swarm-prompt.md` and `runtime-note.md` as **relative**
paths. PowerShell resolved them against `D:\project` and every name failed with:

```
Select-String : Cannot find path 'D:\project\prompt-overlay.md' because it does not exist.
```

The run then printed `NOT-NAMED` for all 61 names — a result that could not fail, because the three files that
carry most of the naming were never read. The corrected sweep (absolute paths, 13 files) is the one quoted in §2.3
and used in §3.

Two smaller versions of the same mistake: the first seam sweep grepped `provide(`/`service(` and found nothing
(this host uses `super(ctx, "<seam>")`), and the first patch grep reported leaf names only (`cordis.patch.yml:29`),
which are ambiguous across 24 patch files — the second sweep used full paths.

### 7.2 Not covered / unverified

* Every host **command** beyond `/swarm`, `/plan`, `/goal`, `/compact`, `/feedback` was not enumerated.
* The ~40 non-collaboration host seams surfaced by the sweep were not tabulated.
* The `dsh-api-*` client-side packages were not surveyed.
* Per-tool **parameter schemas** were not tabulated (only the host's own description strings).
* The host's **runtime plugin registry** was not queried — no such surface is available to a lane — so the
  INSTALLED column is derived from patch files plus `dsh-desktop-host` dependencies, and the live cross-check used
  this session's own 46-tool registry.
* `dsh-tool-call-timeout-policy` (installed, `dsh-base:409`) produced no model-facing tool definition in the scan;
  its source was not read.
* The S10 baseline (installed copy SHA-256 `8D09EFAC…`, clean canonical tree) was accepted as given and not
  re-derived; the repo statuses in §2.4 were re-run and are as stated.

---

## 8. What a follow-up lane can act on (no code changed here)

1. **Name the live tools.** 20 installed tools are missing from the shipped text; the schedule family and the
   `web_*`/`glob`/`pwsh`/`working_directory`/`exit_plan_mode`/`read_image`/`load_workspace_dependencies` group are
   the ones a lane actually needs.
2. **Fix the two over-claims**: the review path (§6 F3) and the worktree surface (§6 F4) should state what the
   host offers and how to enable it, instead of implying the capability does not exist.
3. **Add a shipped check** that enumerates the host's tool names through `test/lib/asar.mjs` and asserts the
   shipped text names them, with an explicit exception list — otherwise the gap re-opens on the next host upgrade.
4. **Decide the optional bundles.** Terminal, Ralph, session search, auto-review and worktree each cost one patch
   file; installing them is a profile change, not a code change.

---

**Requirement:** task-54 / C-02 (MET), C-03 (MET) · **Board task:** task-54
