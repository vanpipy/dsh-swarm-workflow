# Review queue: the switch moves onto its own row under the Components row of the plugin

Work item: `review-queue-switch-panel`
Plugin: `dsh-swarm-workflow` (the existing plugin; this work adds no plugin)
Date: 2026-12-14
Asked for by: the user, in the Web GUI — "Closer, see the picture, one more row next to swarm workflow switcher, add new one switcher under the swarm workflow switcher", with the screenshot of the **Plugins** app's plugin page: the *Components* section with the row *Swarm Workflow* and its own enable switch at the end of the line, and a marked band under that row, between the *Components* list and the *Source* section. The switch that shows the review queue row in the sidebar leaves the line of the component row and becomes **a row of its own, right under it**.

## Part 1 — The design of record

### D1 — Where the switch lives

The host draws the *Components* list of a package page itself. The plugin-manager declares no slot on the line of a
component row, and none between the sections of the page:

> The slots of the Plugins app are `plugins.add.actions`, `plugins.tab`, `plugins.item`, `plugins.bundle.activation`,
> `plugins.bundle.config`, `plugins.row.config`, `plugins.detail.actions`, `plugins.detail.badge` and
> `plugins.detail.section`.
>
> — `dsh-client-ui-plugin-manager/src/client/slot-contract.ts:144-199`

The list is drawn by `RowsSection` (`PluginManagerPage.tsx:301-381`): a `<ul class={css.rows}>` whose items are
`<li class={css.row} data-plugin-row={row.entryId ?? row.rowId}>`; the line of the row carries the icon, the title and
the description, the state, and at its end the row's own switch — the control that enables the plugin (`RowSwitch`,
`:253-271`).

A plugin therefore cannot put a control on that line, nor between the sections, through the slot system. The plugin
**draws the row itself**: a list item of the host's own list, inserted directly behind the row of this plugin, holding
the name of the setting on the left and the control on the right. The row of this plugin is found by the attribute the
host puts on it:

> `<li data-plugin-row={row.entryId ?? row.rowId}>`
>
> — `PluginManagerPage.tsx:16135` (the installed bundle, `dsh-client-ui-plugin-manager/lib/client.js`)

Both ids the plugin knows are accepted: the row id of its own patch (`swarm-workflow`) and the module name
(`dsh-swarm-workflow`, the Loader entry id). A row that carries the module name in its own text is the row of this
plugin either way.

The new item takes the class of the host's own row, so the padding of the row and the hairline between the rows are
the host's (`PluginManagerPage.module.css:1691-1694`): `padding: 12px 2px` with a `0.5px` bottom border. The control
sits at the end of the line, under the switch that enables the plugin.

The host redraws the list whenever its state changes, and a redraw takes the row with it. A `MutationObserver` on
`document.body` puts the row back; the check is scheduled, not immediate, because the page changes on every token of a
running conversation.

### D2 — What the control draws

The control is the host's own switcher, not a checkbox: the `Switch` primitive of `@deepseek-ai/dsh-client-ui-primitives`,
the package the host keeps for shared controls. The primitives are a platform module of every dynamic client bundle
(`packages/client/web/src/platform.ts`, `PLATFORM_MODULES`), so the client half asks the module table for it the same
way it asks for React.

A host that does not answer the module gets a local switch: the same capsule, from the same tokens, drawn in the
client half. The plugin still loads on such a host.

The label *Show the review queue in the sidebar* is the caption of the new row, and the accessible name of the switcher.

### D3 — How the value is read and written

The new row hands the control no form of its own, so the switch reads and writes through the plugin's own settings store —
the form of the namespace the host serves the plugin's `Config` entry under (`swarm-workflow`, or `dsh-swarm-workflow`
for a profile that serves the module name), which the client half already binds and subscribes to. That form is the only
writer: the field name `showReviewQueueInSidebar` and its volatility stay as the host half declares them.

The same store drives the sidebar row, so the row follows the switch with no reload and no second copy of the state.

A host that gives this client half no settings service leaves the switch locked, with a title that says why. The
sidebar row stays, because the switch could not move it.

### D4 — What must not drift

- The field name `showReviewQueueInSidebar` and its volatility stay: the host half exports it under the plugin's own
  namespace, and the switch is the only writer.
- The plugin owns no settings section, no row configuration page and no head control: the switch belongs to the row
  under the Components row.
- The host half does not change: `index.js` keeps its lines.
- The page still never writes the queue. The tool writes.
- The review-queue page keeps its own notice — "The review queue row is hidden from the sidebar" and a button that
  puts the row back — so the row can still be recovered from the page itself.

## Part 2 — The requirements

| Id | Requirement | Observable check |
| --- | --- | --- |
| SR-1 | The switch is drawn on a row of its own, directly under the Components row of this plugin, in the band between the Components list and the Source section. | The new item is the next sibling of the row of the plugin inside the host's list, and it carries no `data-plugin-row` attribute of its own. |
| SR-2 | The new row lives in the host's own Components list, not in a list of its own. | The item's parent is the list that holds the row of the plugin. |
| SR-3 | The row names the setting and carries the control at the end of the line. | The row holds the text *Show the review queue in the sidebar* and the control. |
| SR-4 | The control draws the host's own switcher, named *Show the review queue in the sidebar*, and it follows the value the host serves. | The drawn switch carries that name; its checked state equals the served value. |
| SR-5 | The switch writes the field through the form of the served namespace, under either namespace the host may serve. | The host receives one write of `showReviewQueueInSidebar` with the new value. |
| SR-6 | A host without the settings service locks the switch and says why; the sidebar row stays. | The drawn switch is disabled and its title says the setting is unavailable. |
| SR-7 | A host without the host's primitives still gets a switch of its own. | The control draws a `role="switch"` element of the plugin's own. |
| SR-8 | The row goes back when the host redraws the list. | After the row is removed from the list, one observer tick puts it back right behind the row of the plugin. |
| SR-9 | The row leaves the list with the client half. | After the client half is disposed, the list carries no such row and the observer is disconnected. |
| SR-10 | The sidebar row and its count follow the switch, live. | With the switch on, both are registered; with it off, both are taken away; turning it on again brings them back without a reload. |
| SR-11 | The control is drawn into no other list. | A page whose Components list holds only another package's row carries no control. |

## Part 3 — Not in scope

- The host's Plugins app. The plugin does not change the host, and it does not ask the host for a new slot: the
  placement it needs is a row the host draws, which the host offers no slot for.
- The switcher's look. The control is the host's own primitive; the plugin draws the row around it.
- The review-queue page, the tool and the queue itself. They do not change in this round.

## Part 4 — The evidence

- `node test\run.mjs` → `31 test suites, 2331 checks executed` / `ALL SUITES PASSED (31 suites, 2331 checks)`, exit 0.
  The page suite (`test\review-queue-page.test.mjs`) → `SUITE CHECKS: 33` / `ALL CHECKS PASSED`, exit 0, with the
  checks of SR-1 to SR-11 in it.
- The module-coverage baseline (`test/fixtures/health-baseline.json`) records `client.js` at 2 327 lines; the shipped
  JavaScript set stays at 21 modules and moves from 15 247 to 15 280 lines.
- The running desktop app (the packaged host, profile `desktop`): in **Plugins → Swarm Workflow**, the Components row
  keeps only the host's own switch, and the row under it carries *Show the review queue in the sidebar* with a switch
  at the end of the line, under the switch that enables the plugin. Turning that switch off took the **Review queue**
  row out of the left sidebar, live and with no reload; turning it on again brought it back. The setting was left as
  the user had it.
