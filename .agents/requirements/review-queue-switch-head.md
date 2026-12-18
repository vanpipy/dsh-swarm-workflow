# Review queue: the switch moves into the plugin's page head, as a switcher

Work item: `review-queue-switch-head`
Plugin: `dsh-swarm-workflow` (the existing plugin; this work adds no plugin)
Date: 2026-12-14
Asked for by: the user, in the Web GUI — "Not in the swarm switcher, it is the same level behind the swarm workflow
switcher, please refactor it as the switcher". The switch that shows the review queue row in the sidebar leaves the
component's own page (`plugins.row.config`) and becomes a switcher in the head of the plugin's own page inside the
host's **Plugins** app — the head band that carries the page's own switch, the control that enables the plugin.

## Part 1 — The design of record

### D1 — Where the switch lives

The host's Plugins app draws a detail page in two bands: the **head**, which carries the page's own controls, and the
**body**, which carries the page's own content. The head band holds the update control, the version control, the
uninstall control and the page's own enable switch. The plugin-manager declares one slot for that band:

> `plugins.detail.actions` — Controls at the head of a detail page, **before the page's own switch and uninstall**,
> rendered with the page's subject. An entry renders null for a subject it has no control for.
>
> — `dsh-client-ui-plugin-manager/src/client/slot-contract.ts:186`

A contribution to that slot therefore sits on the same band as the switch that enables the plugin, immediately
before it. That is the place the user asked for.

The subject tells the entry whose page is open: `{ kind: 'bundle', pkg }`, `{ kind: 'row', pkg, row }` or
`{ kind: 'item', id }`. The entry draws only for its own bundle — `pkg.name === 'dsh-swarm-workflow'` — and draws
nothing for a row, for an official plugin, or for another package's page.

The component row's own page loses the switch: the client half registers **no** `plugins.row.config` entry any more,
so the row keeps no configuration page of its own and the Plugins app draws the row's title as plain text again.

### D2 — What the control draws

The control is the host's own switcher, not a checkbox: the `Switch` primitive of
`@deepseek-ai/dsh-client-ui-primitives`, the package the host keeps for shared controls
("ui-primitives is the only place a control can be shared"). The primitives are a platform module of every dynamic
client bundle (`packages/client/web/src/platform.ts`, `PLATFORM_MODULES`), so the client half asks the module table
for it the same way it asks for React.

A host that does not answer the module gets a local switch: the same capsule, from the same tokens, drawn in the
client half (`dsh-client-ui-primitives/src/client/Switch.module.css`). The plugin still loads on such a host.

The label *Show the review queue in the sidebar* stays the control's name: it is the accessible name of the switcher
and the text drawn beside it in the head band.

### D3 — How the value is read and written

The entry is a head contribution, so the host hands it the page's subject and no form. The switch therefore reads and
writes through the plugin's own settings store — the form of the namespace the host serves the plugin's `Config`
entry under (`swarm-workflow`, or `dsh-swarm-workflow` for a profile that serves the module name), which the client
half already binds and subscribes to. That form is the only writer: the field name `showReviewQueueInSidebar` and
its volatility stay as the host half declares them.

The same store drives the sidebar row, so the row follows the switch with no reload and no second copy of the state.

A host that gives this client half no settings service leaves the switch locked, with a title that says why. The
row stays in the sidebar, because the switch could not move it.

### D4 — What must not drift

- The field name `showReviewQueueInSidebar` and its volatility stay: the host half exports it under the plugin's own
  namespace, and the switch is the only writer.
- The plugin owns no settings section and no row configuration page: the switch belongs to the plugin's page head.
- The page still never writes the queue. The tool writes.
- The review-queue page keeps its own notice — "The review queue row is hidden from the sidebar" and a button that
  puts the row back — so the row can still be recovered from the page itself.
- The host half does not change: `index.js` keeps its lines.

## Part 2 — The requirements

| id | requirement | observable check |
| --- | --- | --- |
| SW-1 | The plugin owns no settings section and no row configuration page | the client half registers nothing in `settings.section` and nothing in `plugins.row.config` |
| SW-2 | The switch lives in the plugin page head | exactly one entry is registered in `plugins.detail.actions` |
| SW-3 | The control is a switcher, not a checkbox | the head entry renders the host's `Switch` primitive with the label *Show the review queue in the sidebar* |
| SW-4 | The entry draws nothing for any other page | the entry renders nothing for another package, for a row, and for an official plugin |
| SW-5 | The switch follows the value the host serves | the switcher's checked state is the form's value, under either namespace |
| SW-6 | The switch writes the field through the form of the served namespace | the form receives `showReviewQueueInSidebar` with the new value |
| SW-7 | A host without the settings service locks the switch and says why | the switcher is disabled and its title says the setting is unavailable |
| SW-8 | A host without the host's primitives still gets a switcher | the head entry renders a `role="switch"` control of its own |
| SW-9 | The sidebar row still follows the switch, live | the row is registered and disposed as the switch's value changes |
| SW-10 | The suite and the module-coverage baseline are green | `node test\run.mjs` exits 0 and the baseline records the new span |

## Part 3 — Not in scope

- The host half (`index.js`): unchanged. The switch is a client-side control over a client-side registration.
- The Settings app: it carries no *Swarm workflow* section, and the plugin adds none.
- The Plugins app itself: the host's own code is not changed. The plugin uses the slot the host already declares.
- The queue's states, the verdicts and the severities: unchanged.
- The review-queue page's own layout: unchanged in this round.
- A separate plugin: the work lands in `dsh-swarm-workflow`.

## Part 4 — Evidence

The suite: `node test\run.mjs` (node `C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`, workdir the plugin) → **31 test suites, 2328 checks executed, ALL SUITES PASSED, exit 0**. The page suite alone → **SUITE CHECKS: 30 / ALL CHECKS PASSED**, exit 0.

| Requirement | Verdict | Evidence |
| --- | --- | --- |
| SW-1 | met | `test/review-queue-page.test.mjs` — *the plugin owns no settings section and no row page of its own*: `entriesOf(host, 'settings.section', undefined).length === 0` and no `plugins.row.config` entry |
| SW-2 | met | *the switch sits in the head band of the plugin's own page*: exactly one `plugins.detail.actions` entry, id `swarm-review-queue-switch` |
| SW-3 | met | *the head control draws the host's own switcher, labelled for the sidebar row*: the `Switch` primitive is rendered with the label *Show the review queue in the sidebar* |
| SW-4 | met | *the head control draws nothing for any other page*: nothing for another package, for a row subject, for an item subject, for null |
| SW-5 | met | *the switcher follows the value the Host serves* and *the client half finds the namespace the Host serves, whichever of the two it is* |
| SW-6 | met | *the switcher writes the field through the form of the served namespace*: the form receives `showReviewQueueInSidebar` with the new value |
| SW-7 | met | *a host without the settings service locks the switcher and says why*: disabled, with the title that names the missing service |
| SW-8 | met | *a host without the host's primitives still draws a switcher*: the plugin's own `role="switch"` control is rendered |
| SW-9 | met | the sidebar-row checks of the same suite: the row is registered, taken away live as the value changes, and brought back |
| SW-10 | met | the suite above (exit 0) and `test/fixtures/health-baseline.json`, which records client.js at 2159 lines and the shipped set at 21 modules / 15 112 lines |

The running GUI (the DSH desktop app, window `131938`, after a reload so the client half is the current one):

- Plugins → *View Swarm Workflow* → the plugin's own page. The head band reads `Show the review queue in the sidebar` with a switch beside it, then `Uninstall`, then the plugin's own `Enable Swarm Workflow` switch — the band the host renders the detail actions in, immediately before the page's own switch. The switch is a `Toggle` button whose accessible name is *Show the review queue in the sidebar* (screenshot `84/8440cee2…`, the switch off; `f3/f3fc29c0…`, the switch on).
- Turning it on added the `Review queue` row to the left sidebar at once (`Plugins / Automation tasks / Review queue / More`); turning it off took the row away again — no reload. The value was found off (`C:\Users\leroy\.dsh\profiles\desktop\cordis.patch.yml` line 94: `showReviewQueueInSidebar: false`) and was left off.
- The plugin's README is the text the page shows, and it carries the new home of the switch.

Not verified here: the component page's own head, reached only by scrolling the Components list to the end of the plugin page; the requirement it answers (SW-1) is held by the suite, which asserts that no `plugins.row.config` entry exists and therefore that no component page can carry the switch.
