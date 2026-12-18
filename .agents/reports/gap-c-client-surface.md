# Gap lane C — the host's client/Web surface and how a plugin contributes to it

- **Work item**: `dsh-capability-gap` · **Requirement**: `C-04` (durable copy: `.agents/requirements/dsh-capability-gap.md:63-67`) · **Board task**: `task-55` (owner `client-lane`, revision 3, `in_progress`)
- **Date**: 2026-11-26 · **Lane type**: read-only investigation. One write: this file.
- **Subject**: the host's client packages inside the PACKED asar `D:\software\dsh\resources\app.asar` (182,766,714 B), plus the bundle's own client half `D:\project\dsh-plugins\dsh-swarm-workflow\client.js`.

---

## 1. Verdict

| Requirement / acceptance item | Verdict | Evidence |
|---|---|---|
| **C-04** — the client/Web surface is inventoried: which UI surfaces exist, how a plugin contributes to them, what HMR does to plugin code | **met** | §4 (mechanism), §5 (surface table, 22 UI surfaces + 5 infrastructure packages, each with `file:line` + extension point), §6 (the 103-key slot catalog), §7 (the six questions), §8 (HMR truth) |
| AC-1 — every row cites host or bundle evidence as `file:line` | **met** | every row in §5 and every fact in §4/§7/§8 carries a `file:line`; the only non-`file:line` evidence is the slot catalog, whose descriptors are host source text quoted from `dsh-cordis-client-runner/lib/client.js` |
| AC-2 — every row names the host package it came from | **met** | §5 column 1 |
| AC-4 — facts separated from proposals | **met** | §4–§9 are facts; §10.2 is the only proposal block and is labelled as such |
| AC-5 — the three trees unchanged | **met (partial, method-limited)** | bundle `git status --porcelain` = `?? .agents/` only, HEAD `0cd0087`; canonical `git status --porcelain` = empty. The installed copy's aggregate SHA-256 (`8D09EFAC…C74D37E`) was **not recomputed**: the requirement file does not define the manifest normalisation, and guessing it would have produced a false mismatch. This lane wrote nothing outside `.agents/reports/`, so the installed copy is untouched by construction (it is not a write target of this lane) |
| AC-7 — what the report did not cover + the threshold that ended it | **met** | §11 |
| C-08 — uncovered target-list items + threshold | **met** | §11 |

**Threshold that ended the investigation: budget reached.** The 35-call investigation budget was spent (plus the one licensed exception read, spent on the locale mechanism). Everything else in §11 is marked unverified with the reason.

---

## 2. Method and commands (verbatim)

All extraction and scanning happened under `%TEMP%\dsh-gap-c\` (deleted at the end of the lane). Nothing outside it and this report was written.

```
$node = 'C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
& $node "$env:TEMP\dsh-gap-c\extract.mjs"    # 14 named packages + the full @deepseek-ai name list (307)
& $node "$env:TEMP\dsh-gap-c\extract2.mjs"   # the 81 packages matching /client|workspace|cordis|renderer|entry/
& $node "$env:TEMP\dsh-gap-c\scan.mjs"       # slot/module-loader hits with file:line -> scan.txt (1770 lines)
& $node "$env:TEMP\dsh-gap-c\dump.mjs" dsh-client-ui-subagent dsh-client-ui-schedule dsh-client-ui-tool …   # per-package slot hits
& $node "$env:TEMP\dsh-gap-c\catalog.js"     # the 103 slot-catalog descriptors out of dsh-cordis-client-runner
```

Reads (tool `read`/`grep`) over the extracted tree, cited per row below. Tree state check:

```
git -C D:\project\dsh-plugins\dsh-swarm-workflow status --porcelain   -> ?? .agents/
git -C D:\project\lazible-jcode\config status --porcelain              -> (empty)
git -C D:\project\dsh-plugins\dsh-swarm-workflow rev-parse --short HEAD -> 0cd0087
```

---

## 3. The host's client packages (scope of the inventory)

307 `@deepseek-ai` packages ship in the asar. 27 of them are client-side (`package.json` → `dsh.client` block present) and were extracted and read for this lane.

**Fact (name resolution):** there is **no `dsh-client-ui-agent-team`**. The roster/task-board surface is **`dsh-experimental-client-ui-agent-team`** — experimental scope. There is **no task-board package** at all; the board is rendered by that experimental package from session data.

---

## 4. FACT — how a plugin contributes to a client surface

1. **Mount.** Every client package's `lib/client.js` opens with `window.__ModuleLoader__.load({ id, factory })`; the factory's side effects (including CSS injection) run only when the module is *materialized*, not when the bundle is executed — `dsh-client-modules/lib/client.js:1-37` ("the browser peer of Node's internal ESM loader, built as a lazy CJS table"). A bundle that never calls `load` fails loudly: `client-modules: bundle ${url} loaded without registering "${id}" via __ModuleLoader__.load` (`dsh-client-modules/lib/client.js:874`), and a late `create` throws `client-modules: window.__ModuleLoader__.create called after module-system boot` (`:693`).
2. **Declaration.** `package.json.dsh.client` must declare `platform` (string), `inject`/`external` (string arrays) and `immediately` (boolean) — validated at `dsh-client-modules/lib/client.js:61-75` (`client-modules: ${pkgName} dsh.client.inject must be a string array`). `immediately: true` puts the module in the blocking bootstrap batch — `dsh-client-modules/lib/index.js:451-457` ("head rows in execution order: queue script, application preloads, the blocking bootstrap batch"), `:745` (`immediately: decl.immediately === true`). `<id>/client` resolves to the same exports as the bare package id (`dsh-client-modules/lib/client.js:98-100`).
3. **Registration.** A plugin's `apply(ctx)` receives a context whose `ctx.slots` is the host's slot registry: `inject(key, callback)` at `dsh-client-ui-renderer/lib/client.js:1368` (effect-scoped; disposes on plugin unload) and `register(rawOptions, component)` at `:1813`; the registry is installed by `dsh-client-ui-renderer/lib/client.js:1867` (`new SlotRegistry(ctx).install(createSlotRenderer())`).
4. **There is NO "declare your own slot" API.** `grep -E "declare\(|declareSlot|declareStandard|slots\.declare"` over the whole extracted client tree (81 packages) returned **no matches**. A slot key exists only because a host package declared it — either as a `children:` map of a parent registration (e.g. `dsh-client-ui-conversation/lib/client.js:20092-20131` declares nine children) or by registering an entry that owns children. **A plugin therefore may only contribute into the 103 existing keys; it cannot introduce a new namespace.**
5. **The catalog.** The host documents every key in the runner's source: `dsh-cordis-client-runner/lib/client.js`, 103 descriptors with `key`, `kind` (single / list / keyed / chain), `scope` (root / session / session-maybe), a summary, `declaredBy`, `occupants`, `replaceRisk`, a worked `example` and a `source` pointer into the host repo. Reproduced in §6.
6. **Example of a third-party contribution** (the host's own text, `dsh-cordis-client-runner/lib/client.js:2959-3013`): `ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({ name: 'conversation.composer.dock', id: 'my-entry', order: 100, label: 'My entry' }, …))` — with `id` required ("a fresh id is added beside the shipped entries, while reusing a shipped id puts you in THAT cell and replaces it"), `order` optional (ascending, default 0), `label` optional (`string | (() => string)`, "re-read on every projection so localized text follows the active locale").

---

## 5. FACT — surface table

Every row: host package · `file:line` (paths are relative to `dsh/node_modules/@deepseek-ai/<pkg>/` inside the asar) · what it renders · the extension point another plugin uses.

| # | package | file:line | what it renders | extension point another plugin uses |
|---|---|---|---|---|
| 1 | `dsh-experimental-client-ui-agent-team` | `lib/client.js:222` ("Render the Team roster and read-only task board."), `:239` (data source), `:357-372` (roster), `:373-379+` (task list), `:200-216` (task row fields), `:491-497` (registration), `:478-490` (teammate navigation) | A popover panel from the session header: **Team roster** (`team.members` → `TeamMemberRow`) and a **read-only task board** (`team.tasks`: owner, status/ready/blocked, `blockedBy`, `writeScopes`, `writeScopeWarnings`). Data = the session projection `projectionsBySession[leadSessionId].values.agentTeam` (`:239`) | It registers **one** slot: `conversation.session.header.actions` with `id:"agent-team"`, `order:-20` (`:491-497`). The panel body is **not** a slot → a plugin cannot add rows to the native board. `actions.openTeammate` navigates via `ctx.uiWorkspace.openSession({parentSessionId, childSessionId, mode:"continuable"})` (`:478-490`) |
| 2 | `dsh-client-ui-conversation` | `lib/client.js:20092-20131` (declaration), `:19362` (`renderSlot("conversation.composer.dock", {})`) | The resident composer and its tool row; **declares** nine child keys | The children of `conversation.composer.bar`: `conversation.input.{attachments,overlay,permission,left,plan,right,model,activity}` and `conversation.composer.dock` |
| 3 | `dsh-client-ui-chat` | `lib/client.js:13347-13356` | The composer dock's shipped occupants — ActivityPill (`id:'activity'`), UsagePill (`id:'usage'`) | `conversation.composer.dock` (list/session) with its own `id` + `order` |
| 4 | `dsh-client-ui-jobs` | `lib/client.js:627` (its only slot); `:313` ("keeps the session's roster stream open; it renders nothing at all until the …"), `:612` ("Required services: the jobs rosters, observations, and kill, the slot registry, and dictionaries.") | The background-jobs panel, opened from a session-header action. The package registers **exactly one** slot → the panel body is its own component, not a slot | `conversation.session.header.actions` to open it; a plugin's own jobs-like panel goes to `sidebar.right.pane.tab` |
| 5 | `dsh-client-ui-goal` | `lib/client.js:577`, `:582`, `:604` | The goal bar / goal state in the chat and above the composer | `conversation.user.text.node`, `conversation.chat.node`, `conversation.input.dock` |
| 6 | `dsh-client-ui-plan` | `lib/client.js:654`, `:672`, `:691`, `:696`, `:700` | Plan cards in the chat, plan-review actions, a right-sidebar plan tab (+title), the composer plan control | `conversation.chat.turnTail`, `conversation.plan-review.actions`, `sidebar.right.pane.tab` + `.title`, `conversation.input.plan` |
| 7 | `dsh-client-ui-workflow-run` | `lib/client.js:655` | The workflow-run conversation node (one slot only → the node body is its own component) | `conversation.chat.node` (keyed by `ChatNodeKind`) |
| 8 | `dsh-client-ui-deliverables` | `lib/client.js:2273`, `:2299`, `:2306` | The deliverables card in the chat, a per-tool file view, a right-sidebar deliverables tab | `conversation.chat.turnTail`, `tool.call.toolview`, `sidebar.right.pane.tab` |
| 9 | `dsh-workspace-changes` | `lib/index.js` (38,551 B) + `lib/types/{capture,compare,git,index,numstat,paths,recorder,types}.js` (16 files) | **No UI.** Its `package.json` has **no `dsh.client` block** and the scan found **0** slot hits → it is a server-side change-capture service | none; reached through the `dsh-api-workspace-*` remotes |
| 10 | `dsh-client-ui-schedule` | `lib/client.js:7420`, `:7455`, `:7464`, `:7473`, `:7484`, `:7492`, `:7509`, `:7528`, `:7535` | The reminders/schedule **page** as a main panel keyed by sidebar entry id, plus a sidebar icon, a right-sidebar tab, an overlay, a chat turn tail, a session-header utility and session-row decorations | `main` (keyed/root), `sidebar.panellist`, `sidebar.right.pane.tab` + `.title`, `shell.overlay`, `conversation.chat.turnTail`, `conversation.session.header.utilities`, `sidebar.session.row.leading` / `.hover` |
| 11 | `dsh-client-ui-skill` | `lib/client.js:360`, `:472` | Skill references: a skill view in the transcript and the skill text node | `tool.call.toolview`, `conversation.user.text.node` |
| 12 | `dsh-client-ui-tool` | `lib/client.js:2422-2430` (the `ask_user_question` view), `:2614`, `:2674`, `:2735`, `:2926`, `:2967`, `:4095`, `:4542`, `:4582`, `:4610` | Per-tool presentation in the transcript | `tool.call.toolview` — **keyed by the wire tool name** (`key:"ask_user_question"`), plus `conversation.chat.node` |
| 13 | `dsh-client-ui-trajectory` | `lib/client.js:8205` | The trajectory ledger (one registered view) | `conversation.view` (list/session) |
| 14 | `dsh-client-ui-user-questions` | `lib/client.js:1915`, `:1927` | The ask-user-question composer replacement and its chat node | `conversation.composer` (chain), `conversation.chat.node` |
| 15 | `dsh-client-ui-sidebar` | `lib/client.js:611`, `:650` | The whole left column | `sidebar` (single/root), `shell.leading` |
| 16 | `dsh-client-ui-sidebar-right` | `lib/client.js:5030`, `:5079`, `:5101`, `:5123` | The right column, its corner control and its tab list | `rightbar`, `conversation.session.header.corner`, `sidebar.right.pane.tab` + `.title` |
| 17 | `dsh-client-ui-sidebar-files` | `lib/client.js:1003`, `:1014` | The Files tab body | `sidebar.right.pane.tab` + `.title` |
| 18 | `dsh-client-ui-sidebar-terminal` | `lib/client.js:463`, `:475`, `:484` | The Terminal tab body plus a guide entry | `sidebar.right.tab.guide.entry`, `sidebar.right.pane.tab` + `.title` |
| 19 | `dsh-client-ui-sidebar-browser` | `lib/client.js:1614`, `:1635` | The Browser tab body | `sidebar.right.pane.tab` + `.title` |
| 20 | `dsh-client-ui-sidebar-documentpreview` | `lib/client.js:572`, `:1692`, `:4518`, `:5268`, `:5388`, `:5492`, `:6074`, `:6272`, `:6065`, `:6092`, `:7220`, `:7250` | The document preview body, its toolbar actions, the Office PDF presentation | `sidebar.right.tab.document` + `.action` / `.office.pdf`, `sidebar.right.pane.tab` + `.title` |
| 21 | `dsh-client-ui-subagent` | `lib/client.js:830`, `:838`, `:978`, `:983`, `:990` | The subagent tab, a sidebar chat panel, the session breadcrumb, a session-header action, a composer replacement | `sidebar.right.pane.tab`, `sidebar.chat.conversation`, `conversation.session.header.lineage`, `conversation.session.header.actions`, `conversation.composer` |
| 22 | `dsh-client-ui-workspace` | `lib/client.js:4588`, `:5221`, `:5253`, `:5290`, `:5306`, `:5329` | Workspace browser in the sidebar, session menu items, session-row actions, overlay dialogs, the blank-session hero picker, toasts | `workspace.toast`, `sidebar.workspaces` + `.session.menu.item` + `.session.row.action`, `shell.overlay`, `conversation.hero.workspace` |

Infrastructure packages (not surfaces, but they define the extension points above):

| # | package | file:line | what it is |
|---|---|---|---|
| 23 | `dsh-client-ui-renderer` | `lib/client.js:1368`, `:1813`, `:1817`, `:1434`, `:1450`, `:1465`, `:1867` | Owns the slot registry (`inject`, `register`, `registerFactory`, `install`, `installLocale`, `provideRoot`). **No `declare*` API** |
| 24 | `dsh-client-locale` | `lib/client.js:1503-1533`, `:1140`, `:1490-1495` | The locale service: registers the shell's dictionaries, provides `ctx.provide("locale", locale)`, and installs the locale face into the registry (`ctx.slots.installLocale(locale)`) |
| 25 | `dsh-client-hmr` | `lib/client.js:235`, `:209-230`, `:239`, `:241`, `:262`, `:269-307` | The plugin-events SSE bridge into the module loader |
| 26 | `dsh-client-modules` | `lib/client.js:1-37`, `:61-75`, `:98-100`, `:431-461`; `lib/index.js:451-457`, `:471`, `:674`, `:921` | The client module loader + graph/revision reconciliation |
| 27 | `dsh-cordis-client-runner` | `lib/client.js:117937-385014` | Ships the **slot catalog** (103 descriptors) used in §6 |

**Surface count: 22 client surfaces (rows 1-22) across 27 client packages read (rows 1-27).**

---

## 6. FACT — the extension points a plugin may use (the host's own catalog)

103 keys, reproduced from `dsh-cordis-client-runner/lib/client.js` (descriptor offsets in brackets). `kind`: single = one occupant, list = ordered many, keyed = dispatched by key, chain = ordered replacements. `scope`: root / session / session-maybe.

```
conversation.approval.detail single session        conversation.composer.bar single session-maybe
conversation.chat.assistant-actions list session    conversation.composer.dock list session
conversation.chat.commandview keyed session         conversation.header single session-maybe
conversation.chat.flow single session               conversation.header.leading single root
conversation.chat.message.images single session    conversation.hero.agentPreset single session-maybe
conversation.chat.node keyed session               conversation.hero.brand.mark single root
conversation.chat.reasoning.body single session     conversation.hero.options list session
conversation.chat.turnTail list session             conversation.hero.workspace single root
conversation.chat.user.images single session        conversation.hero.workspace.directoryFlow single root
conversation.composer chain session                conversation.input.activity single session
conversation.input.attachments single session-maybe conversation.input.dock list session
conversation.input.left list session               conversation.input.model single session
conversation.input.model.label single session      conversation.input.overlay list session
conversation.input.permission single session       conversation.input.plan single session
conversation.input.right list session              conversation.plan-review.actions list session
conversation.session single session                conversation.session.header single session
conversation.session.header.actions list session    conversation.session.header.corner single session
conversation.session.header.lineage single session  conversation.session.header.utilities list session
conversation.session.header.views.actions list root conversation.trajectory.images single session
conversation.user.text.node keyed session          conversation.view list session
deliverables.file.actions list session              deliverables.review.file.actions list session
main keyed root                                     main.conversation single session-maybe
plugins.add.actions list root                       plugins.bundle.activation keyed root
plugins.bundle.config keyed root                   plugins.detail.actions list root
plugins.detail.badge list root                     plugins.detail.section list root
plugins.item list root                             plugins.row.config keyed root
plugins.tab list root                              rightbar single root
rightbar.session single session                    root single root
settings.action list root                          settings.close single root
settings.general.item list root                    settings.header single root
settings.launcher single root                      settings.models.footer list root
settings.models.provider-card keyed root           settings.models.sign-in single root
settings.onboarding list root                      settings.plugins.tab list root
settings.section list root                         settings.trigger single root
shell.bottom single root                           shell.leading single root
shell.overlay list root                            shell.quota-notice chain root
sidebar single root                                sidebar.brand.mark single root
sidebar.brand.name single root                     sidebar.chat.conversation single session
sidebar.footer.action list root                    sidebar.panellist list root
sidebar.panellist.actions list root                sidebar.right.pane.tab keyed session
sidebar.right.pane.tab.title keyed session         sidebar.right.tab.document keyed session
sidebar.right.tab.document.action keyed session    sidebar.right.tab.document.actions list session
sidebar.right.tab.document.office.pdf keyed session sidebar.right.tab.document.unpreviewable list session
sidebar.right.tab.files.actions list session       sidebar.right.tab.guide chain session
sidebar.right.tab.guide.actions list root          sidebar.right.tab.guide.entry keyed session
sidebar.right.tab.menu.item list session           sidebar.session.row.hover list root
sidebar.session.row.leading list root              sidebar.settings single root
sidebar.toggle.badge single root                   sidebar.workspaces single root
sidebar.workspaces.directoryFlow single root       sidebar.workspaces.session.menu.item list root
sidebar.workspaces.session.row.action list root    tool.call.images single session
tool.call.toolview keyed session                   tool.view.cordis keyed session
workspace.toast keyed root
```

(103 keys; the list is grouped two-per-line only for width — every key appears exactly once. Source of truth: the host's own descriptors at `dsh-cordis-client-runner/lib/client.js`, first descriptor at offset 117937, last at 385014.)

Two of these deserve the reader's attention for the swarm plugin:

- **`tool.call.toolview` (keyed, session)** — "Keyed Tool call view dispatched by wire Tool name." The host's own use proves the key is the tool name: `ctx.slots.register({ name:"tool.call.toolview", key:"ask_user_question", locale:CONVERSATION_NS, inject:(sessionId)=>({revealPanel, reviewPanel}) }, AskQuestionRow)` (`dsh-client-ui-tool/lib/client.js:2422-2430`).
- **`tool.view.cordis` (keyed, session)** — "Interactive Package-owned region rendered inside the latest eligible `cordis_run` card in the conversation flow." A plugin can render its own region inside a `cordis_run` card.

---

## 7. FACT — the Lead's six questions, answered

**Q1 — the roster / task board, and could a plugin surface its own board?**
Both exist natively, but in the **experimental** package `dsh-experimental-client-ui-agent-team` and as a **read-only** panel: `lib/client.js:222` "Render the Team roster and read-only task board."; roster at `:357-372`; task rows at `:200-216` (owner, status/ready/blocked, `blockedBy`, `writeScopes`, `writeScopeWarnings`); the data comes from the session projection `projectionsBySession[leadSessionId].values.agentTeam` (`:239`). The package registers exactly one slot — the header action (`:491-497`). **A plugin cannot add rows to the native board** (no `declare` API, the panel body is not a slot) and the native board is bound to the host's own team projection, not to the swarm plugin's `.agents/` files. A plugin-owned board is possible — see §8.

**Q2 — `dsh-client-modules`: the packaging/mount contract.**
`window.__ModuleLoader__.load({ id, factory })` is the only mount call (`dsh-client-modules/lib/client.js:1-37`); executing the bundle only *registers* the factory, and every side effect (CSS included) runs at materialization, memoized in `ClientModuleLoader.loadCache`; a factory that requires another registered-but-unmaterialized module materializes it recursively, so load order needs no external sequencing. `package.json.dsh.client` must carry `platform` (string), `inject`/`external` (string arrays), `immediately` (boolean) — `dsh-client-modules/lib/client.js:61-75`; `immediately: true` = blocking bootstrap batch (`lib/index.js:451-457`, `:745`). `<id>/client` resolves to the bare package's exports (`:98-100`). A bundle that never calls `load` is a loud failure (`:874`, `:693`).

**Q3 — jobs / goal / plan / workflow-run / deliverables / schedule / trajectory: generic slot or fixed component?**
**Both, in a specific split.** Each is a *fixed component* of its own package (its panel/node body is not a slot), and each *mounts itself* into the host's generic slots: jobs → `conversation.session.header.actions` (1 slot); goal → 3 slots; plan → 5; workflow-run → 1; deliverables → 3; schedule → 9; trajectory → 1; user-questions → 2; skill → 2; subagent → 5; the sidebar family → 2/4/2/3/2/12. Consequence: a plugin **can** add its own surface beside them (a right-sidebar tab, a main panel, a chat node, a tool view) but **cannot render inside** the jobs panel, the goal bar or a plan card.

**Q4 — HMR: what reloads without a refresh, what needs a rebuild/restart?** (see §8 for the full truth table)

**Q5 — locale: how a plugin's `locale/en.json` + `locale/zh.json` load, and can a plugin add strings to host surfaces?**
The host's own mechanism, read at `dsh-client-locale/lib/client.js:1503-1533`: `apply(ctx)` reads a boot snapshot from the `globalThis.__DSH_LOCALE__` bridge (`:1504-1516`), builds a `LocaleRuntime` (`:1517`), registers its **own** two dictionaries — `locale.register(COMMON_NS, {zh: zh$1, en: en$1})` and `locale.register(SETTINGS_NS, {zh, en})` (`:1518-1525`) — provides the service (`ctx.provide("locale", locale)`, `:1526`), mirrors changes back to the bridge (`:1528-1531`) and installs the locale face into the slot registry (`ctx.slots.installLocale(locale)`, `:1533`). The `zh$1`/`en$1` identifiers are the JSON **this package imports from its own `locale/zh.json` / `locale/en.json`** — i.e. the dictionaries are *bundled*, not fetched at runtime. Therefore: a plugin can put strings into host surfaces by registering its own namespace through the `locale` service and passing `locale: NS` in its slot registration options (the catalog documents `label` as "re-read on every projection so localized text follows the active locale"). **No code path was found in the client tree where the host fetches a *plugin's* `locale/*.json` at runtime** — the swarm plugin's two locale files are only used if its own client bundle imports them (see §10, F-03).

**Q6 — can a plugin shape how its tools are presented?**
Yes, for a tool the plugin owns: `tool.call.toolview` is *keyed by the wire tool name* and the host's own tool package registers its view with `key:"ask_user_question"` (`dsh-client-ui-tool/lib/client.js:2422-2430`). A plugin that ships a tool named e.g. `swarm_board` can register a view under that key and the transcript will render it. There is also `tool.view.cordis` — a package-owned region inside the latest eligible `cordis_run` card (catalog @382328). The plugin ships no tools today, so this surface is unused.

---

## 8. FACT — HMR, stated from code

The bridge: `dsh-client-hmr/lib/client.js` — `EVENTS_ROUTE = "/plugins/events"` (`:235`), plugin name `client-hmr` (`:239`), `inject: ["modules"]` (`:241`). `apply(ctx)` (`:269-307`) subscribes to SSE (via `globalThis.__DSH_TRANSPORT__.fetch` at `:289-298`, otherwise `new EventSource(EVENTS_ROUTE)` at `:299`) and parses frames (`:209-230`):

- frame `rebuilt` `{id, rev}` → `ctx.modules.entries.reload(frame.id, frame.rev)` (`:272`)
- frame `graph` `{graph}` → `ctx.modules.entries.sync(frame.graph)` (`:272`)

What `reload(id, rev)` does — `dsh-client-modules/lib/client.js:431-461`: it is a **no-op while the connected Host serves a release other than the page's boot release** (`if (!this.release.matches) return Promise.resolve();`, `:432`); otherwise it updates that row's `rev`, ignores a duplicate revision (`:450`), removes the entry's owned styles if the entry vanished (`:445-446`) and otherwise calls `replace(entry, id, rev, generation)` (`:455`) — the module's code is swapped **in place**, the new chunk being fetched by revision (`chunkUrl(row, fileName, rev)`, `:860`; reload-target bookkeeping `:746-774`, `:967`).

| Change | Effect | Evidence |
|---|---|---|
| A client bundle is rebuilt and the host emits `rebuilt {id, rev}` | **Reloads in the page, no refresh** — that one module's code is replaced | `dsh-client-hmr/lib/client.js:272` → `dsh-client-modules/lib/client.js:431-461` |
| The client module graph changes (a package added/removed) | **Synced in the page, no refresh** (`entries.sync(graph)`) | `dsh-client-hmr/lib/client.js:272`; `dsh-client-modules/lib/client.js:419-422` (`retry` → `reconcile`) |
| The same revision is published again | Ignored (idempotent) | `dsh-client-modules/lib/client.js:450` |
| A **bootstrap** module is replaced or removed | **Requires a page reload** | `dsh-client-modules/lib/index.js:674` ("replacing bootstrap module ${id} requires a page reload"), `:921` ("removing bootstrap module ${id} requires a page reload") |
| The connected Host switches release | **Plugin updates pause until the page reloads** | `dsh-client-modules/lib/client.js:272`, `:230` |
| The `/plugins/events` stream drops | **Client graph changes stop until the page reloads** | `dsh-client-hmr/lib/client.js:262` |
| The HTML did not preload the client-modules bundle | The shell cannot boot client modules at all (loud failure) | `dsh-client-modules/lib/index.js:471` |

**Boundary of this statement (honest):** the evidence above covers the **client** half only. The channel is a client-side subscription to a host-emitted event stream; **the node half of a plugin (its tools, prompt text, cordis patch) is served by the host process and is not reloaded by this path** — this follows from the fact that the reloaded artifact is a browser chunk (`chunkUrl`, `dsh-client-modules/lib/client.js:860`), but the host's node-side emitter was not read in this lane, so it is an **inference**, not a code-verified fact.

---

## 9. FACT — what the swarm plugin's client half does today

`D:\project\dsh-plugins\dsh-swarm-workflow\client.js` (30 lines) and the manifest's `dsh` block:

- `client.js:1-3` — `window.__ModuleLoader__.load({ id: 'dsh-swarm-workflow', factory(require) { … } })`.
- `client.js:4` — `const React = require('react')`; `:5` `const h = React.createElement`; `:6-7` colours `#247bbf` / `#5aa9e6`.
- `client.js:8-19` — `SwarmGlyph()` returns a static 48×48 SVG (three spokes + three nodes). No text, no label, no state, no event handler.
- `client.js:22` — `inject: ['slots']`; `:24-26` — `ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({ name: 'conversation.composer.dock', id: 'swarm-workflow', order: 5 }, SwarmGlyph))`.
- `package.json` → `dsh.client = { platform: 'web', immediately: true, inject: ['@deepseek-ai/dsh-client-ui-conversation'] }`; `dsh.bundle.patch = './cordis.patch.yml'`.

**So today the plugin contributes exactly one static SVG glyph to the composer dock**: no interactivity, no data, no panel, and no `label` (the dock's register options accept one — the host's own `ActivityPill`/`UsagePill` occupants are labelled). The `dsh-client-ui-conversation` dependency is correct for the key it uses, because that package declares `conversation.composer.dock` in its `children:` map (`dsh-client-ui-conversation/lib/client.js:20092-20131`).

---

## 10. Findings

### 10.1 Facts and gaps (severity)

**F-01 · Material — the native roster/task board is experimental, read-only, and not extensible.** `dsh-experimental-client-ui-agent-team` renders both, but from the host's session projection (`:239`) and with exactly one slot of its own (`:491-497`); no `declare` API exists anywhere in the client tree. The swarm plugin therefore cannot add rows to, or extend, the native board — and the native board shows the *host's* team, not the swarm's `.agents/` requirement set and lane reports.

**F-02 · Material — the swarm client half carries no information.** `client.js:8-19` renders a fixed SVG; `client.js:24-26` registers no `label`, so the dock cell is an unlabelled glyph. It cannot show a task count, a lane state, or anything the agent did.

**F-03 · Non-blocking — the shipped locale files are unused by the client half.** The bundle ships `locale/en.json` + `locale/zh.json` (the installed copy has a `locale/` directory), but `client.js` imports no dictionary and never calls `locale.register(...)`; the host's client-locale package bundles its own JSON instead of fetching it (`dsh-client-locale/lib/client.js:1518-1525`). The two files therefore cost bytes and buy nothing until the client half registers a namespace.

**F-04 · Non-blocking — a plugin cannot introduce a new slot namespace.** No `declare*` API in the client tree (grep over 81 packages, 0 matches). Every future swarm surface must live inside one of the 103 existing keys — `sidebar.right.pane.tab` (keyed), `main` (keyed), `conversation.chat.node` (keyed), `tool.call.toolview` (keyed by tool name), `shell.overlay` (list), `conversation.session.header.actions` (list), `conversation.view` (list), `tool.view.cordis` (keyed).

**F-05 · Material — the plugin has no client-side data path.** `dsh.client.inject` lists only `@deepseek-ai/dsh-client-ui-conversation`; the client half requests no service (`client.js:22` → `inject:['slots']`), so it can render nothing but what it hard-codes. Any board view needs either a host remote (e.g. `dsh-api-workspace-files`, `dsh-api-workspace-controller` — the packages the sibling UI packages inject) or a server-side bridge from the plugin's node half.

**F-06 · Non-blocking — a cheaper transcript path exists.** `tool.call.toolview` is keyed by the wire tool name (host example: `key:"ask_user_question"`, `dsh-client-ui-tool/lib/client.js:2422-2430`), and `tool.view.cordis` lets a package render a region inside the latest `cordis_run` card (catalog @382328). A swarm tool that returns the board would let the plugin show it in the transcript without a new panel.

**F-07 · Non-blocking — the bundle's `runtime-note.md`/session-context claims about HMR need the §8 table.** The client path reloads one rebuilt bundle in place and syncs graph changes, but bootstrap-module replacement/removal, a host release change, or a dropped `/plugins/events` stream all require a page reload; the node half is not covered by that path (inference, see §8).

### 10.2 Proposals (not facts — for the Lead's synthesis under C-06/C-07)

Costs are relative effort, not measurements.

| # | Proposal | Bundle surface that would change | Check that would prove it | Evidence |
|---|---|---|---|---|
| P-1 | Label the composer-dock glyph and make it a live indicator (task count / lane state) | `client.js:24-26` (add `label`, read state from a service) | a test asserting the register options carry a `label`, plus a manual check that the dock shows the count | `dsh-cordis-client-runner/lib/client.js:2959-3013` (label option), F-02 |
| P-2 | Ship the swarm board as a plugin-owned right-sidebar tab (`sidebar.right.pane.tab` + `.title`) fed by a server-side bridge over `.agents/` | `client.js`, `package.json` (`dsh.client.inject` += a workspace/remote package), plus the node half that serves the board | a test asserting the plugin registers `sidebar.right.pane.tab` with its own key; a manual check that the tab opens and lists the tasks | catalog `sidebar.right.pane.tab` @315654; F-01, F-05 |
| P-3 | Publish the board through a tool (`swarm_board`) + `tool.call.toolview` keyed by that tool name | `client.js` (register the toolview), node half (the tool) | a test asserting a `tool.call.toolview` registration whose key is the plugin's tool name | `dsh-client-ui-tool/lib/client.js:2422-2430`; F-06 |
| P-4 | Register a locale namespace so the client's strings are translatable, and make the shipped `locale/*.json` actually used | `client.js` (import + `locale.register(NS, {zh, en})`), `package.json` (`dsh.client.inject` += `@deepseek-ai/dsh-client-locale`) | a test asserting `locale.register` is called with both locales; the plugin's zh/en key sets compared for equality | `dsh-client-locale/lib/client.js:1518-1525`; F-03 |
| P-5 | Correct the plugin's own HMR claims in `runtime-note.md` to the §8 table | `runtime-note.md` | the plugin's guard/test that asserts the claim text | F-07, §8 |

---

## 11. Not covered, unverified items, and the threshold

**Threshold: budget reached.** The 35-call investigation budget was spent; the single licensed exception read was spent on the locale mechanism (`dsh-client-locale/lib/client.js:1490-1549`). The report is written from the evidence collected up to that point.

Target-list items, status:

| Target-list item | Status |
|---|---|
| 1. `dsh-client-ui-agent-team` | **The named package does not exist.** Covered instead: `dsh-experimental-client-ui-agent-team` (roster + read-only task board, §5 row 1). Its **server** half (`dsh-experimental-agent-team`) was **not extracted or read** — the projection that feeds the board (`values.agentTeam`) was not traced to its producer. UNVERIFIED |
| 2. `dsh-client-ui-jobs` | Partly covered: slot registration `:627` and the component's own comments `:313`/`:612` were read. The panel's **render body was not read** → what it renders beyond "a jobs panel opened from a header action" is UNVERIFIED |
| 3. `dsh-client-ui-goal` | Partly covered: its three slot registrations read (`:577`, `:582`, `:604`); the goal bar's **render body was not read** |
| 4. `dsh-client-ui-plan` | Slot registrations read (`:654`, `:672`, `:691`, `:696`, `:700`); the plan card **render body was not read** |
| 5. `dsh-client-ui-workflow-run` | Slot registration read (`:655`); the node's **render body was not read** |
| 6. `dsh-client-ui-deliverables` + `dsh-workspace-changes` | Covered for structure (slots + the absence of any client block in `dsh-workspace-changes`); the deliverables **render body and the change-capture API were not read** |
| 7. `dsh-client-ui-schedule` | Slot registrations read (9 anchors); the schedule **page render body was not read** |
| 8. `dsh-client-ui-skill`, `-tool`, `-trajectory` | Covered for the extension points; `-tool`'s **toolview register options were read** (`:2422-2430`) — the *rendering* of the views was not read in detail. The `dsh-agent-tool-presentation` package named in the Lead's question 6 **does not exist** in this host (the package is `dsh-client-ui-tool`); UNVERIFIED whether an equivalent service package exists under another name |
| 9. `dsh-client-hmr`, `dsh-client-modules`, `dsh-client-locale` | Covered: HMR (:209-307) + the loader (:431-461, :1-37, :61-75, :98-100) + the locale service (:1503-1533) all read. **Not covered**: the host's node-side `/plugins/events` emitter and the node-side plugin rebuild path (§8's inference) |
| 10. the bundle's `client.js` + `package.json` | Covered in full (§9) — both files read (30 lines + the `dsh` block) |

Other things explicitly **not** done in this lane:

- **No fault injection and no failure proof** — that is the other lanes' contract (round-2 `P-02`); this lane is read-only by design, so there is no "failure proof" section.
- **The installed copy's aggregate SHA-256 was not recomputed** (AC-5): the manifest normalisation is undefined in the requirement file, and a guessed normalisation would have produced a false mismatch. The copy was not written to.
- **`dsh-client-ui-agent-preset`'s "roster"** (a roster of agent *presets*, `dsh-client-ui-agent-preset/lib/client.js:878-2284`) was seen in a search and deliberately **not** covered — it is not in the target list and is not the team roster. Noted so the two are not confused later.
- **`dsh-client-ui-plugin-manager` / `-plugin-market`, `-commands`, `-reference`, `-approval`, `-input-trigger`, `-model-selection`, `-theme`, `-settings*`** were not inventoried (out of the frozen target list). The catalog nevertheless shows the plugin-facing keys among them: `plugins.item`, `plugins.tab`, `plugins.detail.section`, `plugins.bundle.config`, `settings.section`, `settings.plugins.tab` (§6) — these are the host's **plugin-management** surfaces, and a swarm plugin could surface itself there; the owning packages were not read.
- The bundle's `runtime-note.md`, `index.js`, `cordis.patch.yml` were not read (out of this lane's scope; they belong to C-05).

---

## 12. Requirement id and task id

- **Requirement**: `C-04` — "The client/Web surface is inventoried: which UI surfaces exist (roster, task board, jobs panel, goal bar, plan cards, workflow-run node, deliverables card, schedule page, sidebar panels, skill references), how a plugin contributes to them, and what HMR does to plugin code. check: each row names the client package, its file+line, and the extension point. source: host packages `dsh-client-ui-*`, `dsh-client-hmr`, `dsh-client-modules`, `dsh-workspace-changes`." — `.agents/requirements/dsh-capability-gap.md:63-67`.
- **Task**: `task-55` (board), owner `client-lane`, revision 3. Related shared constraints honoured: C-08 (uncovered items + threshold, §11), AC-1/AC-2 (citations and package names), AC-4 (facts vs proposals), AC-7.
- **Writes performed**: this file only. The three trees were not modified (bundle `git status --porcelain` = `?? .agents/`; canonical clean; HEAD `0cd0087`). Scratch `%TEMP%\dsh-gap-c\` was deleted.
