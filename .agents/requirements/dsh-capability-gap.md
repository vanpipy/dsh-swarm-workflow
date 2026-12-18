# Work item: DSH capability gap for the swarm plugin

Work item id: `dsh-capability-gap`
Requirement set written by: Team Lead (lead)
Date: 2026-11-26
User request (m04509): "我认为我们应该根据dsh特性支持情况 补充对应的能力 请先调查一下"
= investigate what DeepSeek Harness actually supports on this host, so that the swarm plugin
can be given the matching capabilities. Investigation first; implementation is a later decision.

## Environment facts the lanes may rely on (do not re-derive)

- Host install: `D:\software\dsh\resources\app.asar` — **packed** asar (182,766,714 B).
  The host source lives inside it at `dsh/node_modules/@deepseek-ai/<pkg>/`.
- `D:\software\dsh\resources\app.asar.unpacked\dsh\` exists (unpacked sidecars only).
- The container can be read with the bundle's own reader:
  `D:\project\dsh-plugins\dsh-swarm-workflow\test\lib\asar.mjs`
  exports `readAsarHeader(asarPath)` → `{ header, base }` and
  `extractAsarTree(asarPath, header, base, sourcePath, destDir)`.
  A source path is relative to the container root, e.g. `dsh/node_modules/@deepseek-ai/dsh-tool-jobs`.
- A package inventory (307 scoped packages + unscoped list) was already produced at
  `%TEMP%\dsh-host-inventory.json` (fields: pkg, files, version, desc, manifestKeys, topEntries).
  It is a MAP, not evidence: a claim still needs the package's own source read.
- Node is NOT on PATH: `C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe` (v24.21.0).
- Shell: Windows PowerShell 5.1. `pwsh` / `powershell.exe` are NOT on PATH; only
  `C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe` runs.
- Bundle under study: `D:\project\dsh-plugins\dsh-swarm-workflow` @ git HEAD `0cd0087` (one commit ahead of origin).
- **READ-ONLY trees**: the installed copy `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow`
  (SHA-256 of its sorted `rel|len|sha256` manifest = `8D09EFAC648754340886756464061441D6A29D2A931E715DEE3B79297C74D37E`)
  and the canonical repo `D:\project\lazible-jcode\config` @ `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`.
  No lane may modify the bundle, the installed copy, the canonical repo, or git state.
- Scratch: every lane extracts only into its own `%TEMP%\dsh-gap-<lane>\` and deletes it afterwards.

## Requirements

C-01 — The host's plugin-facing registration surface is enumerated from the host's own code, with
`file:line` evidence: which packages let a plugin register model-facing tools, human slash commands,
agent skills, system-prompt passages, client modules, host patches, and settings; and which
`package.json.dsh` manifest fields enable each of them.
check: every entry names the host package, the source file and line, and the registration key.
source: host packages `dsh-tools`, `dsh-commands`, `dsh-skill`, `dsh-system-prompt`, `dsh-client-modules`,
`dsh-package-manifest`, `dsh-cordis-host-runner`, `dsh-cordis-client-runner`.

C-02 — Every model-facing tool the host ships is inventoried: tool name, owning package, and what it
does. The inventory must include the surfaces this session's shipped policy already names
(`subagent`, `subagent_fork`, `workflow`, `spawn_teammate`, `todo_write`, `job_output`, `job_kill`,
`job_list`, `schedule_*`, `ask_user_question`, `create_goal`/`get_goal`/`update_goal`,
`list_agents`/`send_message`/`interrupt_agent`, `swarm_task`, `swarm_child`, `read`/`write`/`edit`,
`glob`/`grep`, `web_search`/`web_fetch`, `present`, `load_workspace_dependencies`, `acp_*`) and every
tool the host ships that the bundle's shipped text does not name.
check: one row per tool with `package` and the file+line where the tool is defined.
source: host packages `dsh-tool-*`, `dsh-experimental-tool-*`.

C-03 — The host's durable/collaboration service seams are inventoried with the exact service name and
the model-facing tool that reaches them: goals (`dsh-goal`, `dsh-goal-round-driver`), reminders
(`dsh-schedule`), background jobs (`dsh-jobs`), workflow (`dsh-workflow`), subagents
(`dsh-subagent*`), agent teams (`dsh-experimental-agent-team`, `dsh-experimental-tool-agent-team`),
session query (`dsh-session-query`, `dsh-tool-session-query`), worktrees
(`dsh-experimental-worktree`, `dsh-experimental-tool-worktree`), Ralph loop (`dsh-tool-ralph`),
auto-review (`dsh-experimental-auto-review`), MCP bridge (`dsh-mcp-client`).
check: each row states the service seam, the tool, and whether the desktop profile installs it.
source: the named host packages.

C-04 — The client/Web surface is inventoried: which UI surfaces exist (roster, task board, jobs panel,
goal bar, plan cards, workflow-run node, deliverables card, schedule page, sidebar panels, skill
references), how a plugin contributes to them, and what HMR does to plugin code.
check: each row names the client package, its file+line, and the extension point.
source: host packages `dsh-client-ui-*`, `dsh-client-hmr`, `dsh-client-modules`, `dsh-workspace-changes`.

C-05 — The bundle's current footprint is mapped: every host surface the plugin already uses (index.js
registrations, client.js, cordis.patch.yml, package.json manifest fields, shipped skills) and every
host surface its shipped text claims, overstates or omits.
check: each row cites the bundle file+line.
source: `index.js`, `client.js`, `cordis.patch.yml`, `package.json`, `runtime-note.md`,
`prompt-overlay.md`, `swarm-prompt.md`.

C-06 — A gap list exists: every host capability the plugin does not use, classified as
(a) already reachable by the agent through a host tool, so only the policy text needs to mention it;
(b) reachable by the plugin's own code through a service seam, so the plugin can implement it;
(c) not reachable without a host change. Each gap states its evidence, its benefit, its cost/risk,
and the bundle surface that would have to change.
check: every gap has one class, one evidence citation, and one named bundle surface.

C-07 — Every proposal names the exact bundle file that would change and the check that would prove
it (a test, a guard run, or a command whose output must change).
check: no proposal without a file and a check.

C-08 — The investigation states which target-list items it did NOT cover and which threshold ended it
(target exhausted / verdict established / budget reached / blocked).

## Shared constraints

- Canonical repo and the installed copy are read-only; the bundle is not modified by any lane.
- No commit, no stage, no network access, no new dependency.
- "a check that passes whatever happens is not verification": a lane that claims a host capability
  exists must cite the code that implements it, not only a package description. If only the
  description was available, say so.
- A lane writes exactly one file: its own report under `.agents/reports/`. No lane writes another
  lane's report, and no lane writes `.agents/requirements/`.
- The three trees are compared before and after: installed-copy SHA-256, bundle `git status --porcelain`,
  canonical `git status --porcelain`.

## Acceptance criteria (the Lead's verification target set)

AC-1 — Every gap row and every proposal cites host or bundle evidence as `file:line`.
AC-2 — Every capability row in C-02/C-03/C-04 names the host package it came from.
AC-3 — The gap table classifies every entry (a)/(b)/(c) and no row is unclassified.
AC-4 — Facts (host capability exists, with evidence) are separated from proposals (what the plugin
should do about it) in every report.
AC-5 — The installed copy's SHA-256 is still `8D09EFAC…C74D37E`, the bundle's `git status --porcelain`
still shows only `?? .agents/`, and the canonical's shows nothing.
AC-6 — The Lead's synthesis ranks the proposals by value against cost, and names the three to do first.
AC-7 — Every report states what it did not cover and the threshold that ended it.
