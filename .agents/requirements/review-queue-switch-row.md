# Review queue: the switch moves into the Components row of the plugin

Work item: `review-queue-switch-row`
Plugin: `dsh-swarm-workflow` (the existing plugin; this work adds no plugin)
Date: 2026-12-14
Asked for by: the user, in the Web GUI — "I mean behind this", with the screenshot of the **Plugins** app's *Components* section: one row, *Swarm Workflow*, the state *Running*, and the switch that enables the plugin at the end of the line. The switch that shows the review queue row in the sidebar leaves the head band of the plugin's own page and becomes a switcher **in that row, right behind the switch that enables the plugin**.

## Part 1 — The design of record

### D1 — Where the switch lives

The host draws the *Components* list of a package page itself. The plugin-manager declares no slot on the line of a
component row:

> The slots of the Plugins app are `plugins.add.actions`, `plugins.tab`, `plugins.item`, `plugins.bundle.activation`,
> `plugins.bundle.config`, `plugins.row.config`, `plugins.detail.actions`, `plugins.detail.badge` and
> `plugins.detail.section`.
>
> — `dsh-client-ui-plugin-manager/src/client/slot-contract.ts:144-199`

The row line is drawn by `RowsSection` (`PluginManagerPage.tsx:301-381`): the icon, the title and the description, the
state, and at the end the row's own switch — the control that enables the plugin (`RowSwitch`, `:253-271`).

A plugin therefore cannot put a control there through the slot system. The plugin **draws the control into the row
itself**: a `<span data-swarm-review-row-switch>` inserted directly after the host's `button[role="switch"]`, holding a
React root (`react-dom/client`, a platform module of every dynamic client bundle) that renders the control. The row of
this plugin is found by the attribute the host puts on it:

> `<li data-plugin-row={row.entryId ?? row.rowId}>`
>
> — `PluginManagerPage.tsx:16135` (the installed bundle, `dsh-client-ui-plugin-manager/lib/client.js`)

Both ids the plugin knows are accepted: the row id of its own patch (`swarm-workflow`) and the module name
(`dsh-swarm-workflow`, the Loader entry id). A row that carries the module name in its own text is the row of this
plugin either way.

The host redraws the list whenever its state changes, and a redraw takes the control with it. A `MutationObserver` on
`document.body` puts the control back; the check is scheduled, not immediate, because the page changes on every token
of a running conversation.

### D2 — What the control draws

The control is the host's own switcher, not a checkbox: the `Switch` primitive of `@deepseek-ai/dsh-client-ui-primitives`,
the package the host keeps for shared controls. The primitives are a platform module of every dynamic client bundle
(`packages/client/web/src/platform.ts`, `PLATFORM_MODULES`), so the client half asks the module table for it the same
way it asks for React.

A host that does not answer the module gets a local switch: the same capsule, from the same tokens, drawn in the
client half. The plugin still loads on such a host.

The label *Show the review queue in the sidebar* stays the control's name: it is the accessible name of the switcher
and its tooltip. The row carries no room for a caption beside a second switch, so the control is a switch with a name
and a title, not a checkbox with a text label.

### D3 — How the value is read and written

The row hands the control no form of its own, so the switch reads and writes through the plugin's own settings store —
the form of the namespace the host serves the plugin's `Config` entry under (`swarm-workflow`, or `dsh-swarm-workflow`
for a profile that serves the module name), which the client half already binds and subscribes to. That form is the only
writer: the field name `showReviewQueueInSidebar` and its volatility stay as the host half declares them.

The same store drives the sidebar row, so the row follows the switch with no reload and no second copy of the state.

A host that gives this client half no settings service leaves the switch locked, with a title that says why. The
sidebar row stays, because the switch could not move it.

### D4 — What must not drift

- The field name `showReviewQueueInSidebar` and its volatility stay: the host half exports it under the plugin's own
  namespace, and the switch is the only writer.
- The plugin owns no settings section, no row configuration page and no head control: the switch belongs to the
  Components row.
- The host half does not change: `index.js` keeps its lines.
- The page still never writes the queue. The tool writes.
- The review-queue page keeps its own notice — "The review queue row is hidden from the sidebar" and a button that
  puts the row back — so the row can still be recovered from the page itself.

## Part 2 — The requirements

| Id | Requirement | Observable check |
| --- | --- | --- |
| SR-1 | The switch is drawn **in** the Components row of this plugin, right behind the switch that enables the plugin. | The control node is the next sibling of the host's `button[role="switch"]` inside that row. |
| SR-2 | The control is drawn into no other row. | A page whose Components list holds only another package's row carries no control. |
| SR-3 | The plugin owns no settings section, no row configuration page and no head control. | The host holds no `settings.section`, no `plugins.row.config` and no `plugins.detail.actions` entry of this plugin. |
| SR-4 | The control draws the host's own switcher, named *Show the review queue in the sidebar*, and it follows the value the host serves. | The drawn switch carries that name; its checked state equals the served value. |
| SR-5 | The switch writes the field through the form of the served namespace, under either namespace the host may serve. | The host receives one write of `showReviewQueueInSidebar` with the new value. |
| SR-6 | A host without the settings service locks the switch and says why; the sidebar row stays. | The drawn switch is disabled and its title says the setting is unavailable. |
| SR-7 | A host without the host's primitives still gets a switch of its own. | The control draws a `role="switch"` element of the plugin's own. |
| SR-8 | The control goes back into the row when the host redraws the list. | After the control is removed from the row, one observer tick puts it back behind the host's switch. |
| SR-9 | The control leaves the row with the client half. | After the client half is disposed, the row carries no control and the observer is disconnected. |
| SR-10 | The sidebar row and its count follow the switch, live. | With the switch on, both are registered; with it off, both are taken away; turning it on again brings them back without a reload. |

## Part 3 — Not in scope

- The host's Plugins app. The plugin does not change the host, and it does not ask the host for a new slot: the
  placement it needs is inside a row the host draws, which the host offers no slot for.
- The switcher's visible caption. The row carries two switches and no room for a text label; the name lives in the
  accessible name and the tooltip.
- The review-queue page, the tool and the queue itself. They do not change in this round.

## Part 4 — The evidence

- `node test\run.mjs` → `31 test suites, 2330 checks executed` / `ALL SUITES PASSED (31 suites, 2330 checks)`, exit 0.
  The page suite (`test\review-queue-page.test.mjs`) → `SUITE CHECKS: 32` / `ALL CHECKS PASSED`, exit 0, with the
  checks of SR-1 to SR-10 in it.
- The module-coverage baseline (`test/fixtures/health-baseline.json`) records `client.js` at 2 294 lines; the shipped
  JavaScript set stays at 21 modules and moves from 15 112 to 15 247 lines.
- The running desktop app (the packaged host, profile `desktop`): in **Plugins → Swarm Workflow**, the Components row
  carries a second switch directly behind the switch that enables the plugin. Turning it on put the **Review queue**
  row back into the left sidebar, live, with no reload; the profile's user value reads `showReviewQueueInSidebar: true`.
