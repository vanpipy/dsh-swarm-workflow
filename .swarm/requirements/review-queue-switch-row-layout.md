# Review queue: the row of the switch is laid out like the row of the plugin

Work item: `review-queue-switch-row-layout`
Plugin: `dsh-swarm-workflow` (the existing plugin; this work adds no plugin)
Date: 2026-12-14
Asked for by: the user, in the Web GUI — "很好 请保持布局和 swarm workflow swicher 一致" ("Good, please keep the layout consistent with the swarm workflow switcher"), after the round that gave the switch a row of its own under the *Components* row of the plugin's page in the host's **Plugins** app. The row keeps its place; it now reads like the row of the plugin above it.

## Part 1 — The design of record

### D1 — The row takes the parts of the host's own row

The host draws the *Components* list of a package page itself. A row is `<li class="row" data-plugin-row=…>` → `<div class="rowLine">` → [`<span class="rowIcon">` with the artwork, `<div class="rowMain">` (the title, the description, the ids), `<span class="rowState">`, the host's own switch]. The host's own row decides the look: `.row` gives the padding and the hairline, `.rowLine` the flex line and its 16px gap, `.rowMain` the column of text, `.rowId` the type of the title.

The row of the switch is built from the row the host drew: it reads the line, the icon, the column of text and the class of the title out of it and copies them, so the two rows read as one list. The name of the setting stands in the column of the title; the switch stands at the end of the line, where the host puts its own switch.

The copy is of the host's own DOM, not of values the plugin holds: the class names come from the row the host drew, so the row of the switch follows the host when the host changes its own row. The icon is copied with its children, so the artwork is the plugin's own artwork in the host's own frame.

A host that draws no parts of its own row — no line, no icon, no column of text — gets a plain line: the text on the left, the control on the right, with the type of the host's own title (13.5px/20px, weight 500, label-primary). The plugin still loads on such a host.

### D2 — Where the row lives (unchanged)

The row of the switch stays on its own row, directly under the *Components* row of this plugin, in the band between the *Components* list and the *Source* section. The host offers no slot in that band, so the plugin draws the row itself and a MutationObserver puts it back when the host redraws the list. That is the placement of the previous round; its record is `review-queue-switch-panel.md`.

### D3 — What must not drift

- The control is still the host's own switcher, with the plugin's own capsule as the fallback; the name of the setting, the field `showReviewQueueInSidebar` and its volatility stay; the host half does not change.
- The row keeps its place under the *Components* row.
- The plugin owns no settings section, no row configuration page and no head control.
- The page never writes the queue.

## Part 2 — The requirements

| Id | Requirement | Observable check |
| --- | --- | --- |
| SR-1 | The row of the switch is laid out like the row of the plugin: it takes the class of the host's row, of the host's line, of the host's column of text and of the host's title. | The row carries the class of the host's row; the line inside it carries the class of the host's line; the column of text carries the class of the host's column; the title inside it carries the class of the host's title. |
| SR-2 | The row of the switch carries the icon of the host's row, with its artwork. | The line starts with a copy of the host's icon, and that copy holds the artwork. |
| SR-3 | The switch stands at the end of the line, where the host puts its own switch. | The control is the last child of the line. |
| SR-4 | The name of the setting stands in the column of the title. | The title inside the column of text says *Show the review queue in the sidebar*. |
| SR-5 | A host that draws no parts of its own row still gets the setting and the control. | On a row without a line, the row of the switch names the setting and carries the control. |
| SR-6 | The row of the switch stays on its own row, directly under the *Components* row of this plugin. | The row of the switch is the next sibling of the row of the plugin inside the host's list. |
| SR-7 | The row goes back when the host redraws the list, and leaves with the client half. | After the row is removed from the list, one observer tick puts it back right behind the row of the plugin; after the client half is disposed, the list carries no such row. |

## Part 3 — Not in scope

- The host's **Plugins** app and its row markup: the plugin copies what the host drew and changes nothing there.
- The look of the control: the host's own switcher, as in the previous round.
- The place of the row: it stays under the *Components* row.
- The review-queue page, the review tool and the queue itself.

## Part 4 — The evidence

- `node test\review-queue-page.test.mjs` → `35 checks`, ALL CHECKS PASSED, exit 0.
- `node test\run.mjs` → `31 test suites, 2333 checks executed`, ALL SUITES PASSED, exit 0.
- `node --check client.js` → exit 0. `client.js` moved from 2327 to 2417 lines; the module-coverage baseline was re-recorded (`test/fixtures/health-baseline.json`): the shipped JavaScript set stays at 21 modules and moves from 15280 to 15370 lines; `index.js` keeps its 2994 lines and the four `tools/review` modules keep theirs.
- The running desktop app (**Plugins** → *Swarm Workflow*): the row of the switch sits directly under the row of the plugin, carries the same icon in the same frame, the name stands in the column of the title, and the switch stands at the end of the line, aligned with the switch of the plugin above it.
