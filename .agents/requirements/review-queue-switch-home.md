# Review queue: the switch moves to the plugin's own component page

Work item: `review-queue-switch-home`
Plugin: `dsh-swarm-workflow` (the existing plugin; this work adds no plugin)
Date: 2026-12-13
Asked for by: the user, in the Web GUI — "Please move "Show the review queue in the sidebar" to switcher under
swarm plugin components". The target was chosen with the user: the switch renders on the plugin's own component
page inside the host's **Plugins** app, and the Settings-app section is removed — a move, not a copy.

## Part 1 — The design of record

### D1 — Where the switch lives

The switch that shows or hides the **Review queue** row belonged to a section of the Settings app: the plugin
registered `settings.section` with id `swarm-workflow`, and the host drew one switch under it. The user asked for
it to move to the plugin's own component page, so that the control sits with the plugin it controls, inside the
**Plugins** app.

The client half therefore registers no `settings.section` at all, and registers a component in the
`plugins.row.config` slot instead.

The key the Plugins app addresses a row's configuration page by is `<package name>#<row id>`
(`dsh-client-ui-plugin-manager/src/client/config-ledger.ts`, `rowConfigKey`). This plugin's own patch declares the
row `swarm-workflow` in `cordis.patch.yml`, and the package is `dsh-swarm-workflow`, so the key is
`dsh-swarm-workflow#swarm-workflow`. A profile that renames the row to the module name is covered by a second
key, `dsh-swarm-workflow#dsh-swarm-workflow`.

### D2 — What the component page draws

The component draws one switch, labelled *Show the review queue in the sidebar* — the same label the section used,
so the control is the same control in a new place. It draws it only in the **page** view: the summary view is the
row's own description in the components list, and a switch does not belong there.

When the host gave the page nothing to write through — no settings service and no form — the switch is disabled
and the honest note is shown: the setting is unavailable. The row stays in the sidebar, because the switch could
not move it.

### D3 — How the value is read and written

The Plugins app hands the page the form of the row's namespace (`formFor(openRow.rowId)`). The switch therefore
has two writers, and one value:

- **Read**: the store's live value when this client half holds the settings service's own form; otherwise the
  owner form's `state.value.showReviewQueueInSidebar`; otherwise `true` (the row is shown by default).
- **Write**: the store's form when there is one — it owns the revision fence; otherwise the owner form's
  `mutate([{ op: 'set', path: ['showReviewQueueInSidebar'], value }], revision)`, the host's own path-edit op
  shape (`SettingsPathOpView`).

Either way the sidebar row reads the same value, so the row follows the switch with no reload and no second
copy of the state.

### D4 — What must not drift

- The field name `showReviewQueueInSidebar` and its volatility stay: the host half exports it under the plugin's
  own namespace, and the switch is the only writer.
- The page still never writes the queue. The tool writes.
- The review-queue page keeps its own notice — "The review queue row is hidden from the sidebar" and a button
  that puts the row back — so the row can still be recovered from the page itself.
- The host half does not change: `index.js` keeps its 2 994 lines.

## Part 2 — The requirements

| id | requirement | observable check |
| --- | --- | --- |
| SH-1 | The plugin registers no settings section of its own | the client half registers nothing in `settings.section` |
| SH-2 | The switch lives in the `plugins.row.config` slot under the key the Plugins app addresses | exactly one component is registered under `dsh-swarm-workflow#swarm-workflow` |
| SH-3 | The component page draws one switch, labelled for the sidebar row | the page view renders a labelled checkbox, `Show the review queue in the sidebar` |
| SH-4 | The summary view draws nothing | the summary view renders no switch |
| SH-5 | The switch follows the form the Plugins app hands it | the checkbox is checked/unchecked as the owner form's value says |
| SH-6 | The switch writes through the form the Plugins app hands it | the owner form receives `{ op: 'set', path: ['showReviewQueueInSidebar'], value }` at the form's revision |
| SH-7 | A host with neither a settings service nor a form says the setting is unavailable | the switch is disabled and the note is drawn; the row stays |
| SH-8 | The sidebar row still follows the switch, live | the row is registered and disposed as the switch's value changes |
| SH-9 | The suite and the module-coverage baseline are green | `node test\run.mjs` exits 0 and the baseline records the new span |

## Part 3 — Not in scope

- The host half (`index.js`): unchanged. The switch is a client-side control over a client-side registration.
- The Settings app: it carries no *Swarm workflow* section after this round, and the plugin adds no other
  section to it.
- The queue's states, the verdicts and the severities: unchanged.
- The review-queue page's own layout: unchanged in this round.
- A separate plugin: the work lands in `dsh-swarm-workflow`.

## Part 4 — Evidence

The suites run with the host's own binary as Node:
`& "C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe" test\run.mjs`
in `D:\project\dsh-plugins\dsh-swarm-workflow` → **ALL SUITES PASSED (31 suites, 2329 checks)**, exit 0.
`review-queue-page.test.mjs` (the client half) carries 14 checks; every one of the round's requirements is checked there.

| id | how it was checked | what the check said |
| --- | --- | --- |
| SH-1 | `test/review-queue-page.test.mjs` — "the plugin owns no settings section of its own" | the client half registers nothing in `settings.section`; the Settings-app section is gone |
| SH-2 | "the plugin registers its component page under the key the Plugins app addresses" | exactly one component under `dsh-swarm-workflow#swarm-workflow` |
| SH-3 | "the component page renders one switch, labelled for the sidebar row" | the page view renders a labelled checkbox: *Show the review queue in the sidebar* |
| SH-4 | "the summary view of the component page draws nothing" | the summary view renders `null` |
| SH-5 | "the component page follows the form the Plugins app hands it" | the checkbox is checked as the owner form's `state.value.showReviewQueueInSidebar` says |
| SH-6 | "the component page writes through the form the Plugins app hands it" | the owner form receives `{ op: 'set', path: ['showReviewQueueInSidebar'], value: false }` at the form's revision (7) |
| SH-7 | "a host without the settings service and without a form says the setting is unavailable" | the switch is disabled and the note is drawn; the row stays |
| SH-8 | "with the switch on, the sidebar row and its count are registered", "with the switch off, the sidebar row and its count are taken away, live", "turning the switch on again brings the sidebar row back, without a reload", "the main page stays registered while the row is hidden" | the row is registered, disposed and restored by the switch's value; the page stays |
| SH-9 | the whole suite and the module-coverage gate | 31 suites / 2329 checks pass; the baseline records `client.js` at 2 148 lines (21 modules, 15 101 lines) |

Beyond the suites, the round was verified in the running GUI (the plugin was toggled off and on, then the window was
refreshed):

- **Plugins → Swarm Workflow → the component page** draws exactly one control: the checked switch
  *Show the review queue in the sidebar*;
- unchecking it removed the **Review queue** row from the left sidebar at once — the sidebar read
  `Plugins / Automation tasks / More` — and checking it again brought the row back with no reload;
- the **Settings** app (Ctrl+,) now lists only *General*, *Models*, *Agent presets*, *Network proxy* and *bili*:
  the *Swarm workflow* section is gone.

The module-coverage baseline was re-recorded for the round: the shipped set stays at 21 modules and moves from
15 037 lines to 15 101 lines (`client.js` 2 084 → 2 148; `index.js` keeps its 2 994 lines; the four `tools/review`
modules keep theirs). The measurement was made with the gate's own rules — the file's lines, the LF split, one
trailing empty segment dropped — by the scratch script `D:\project\.agents\tmp\measure-modules.mjs`, and the
baseline was rewritten by `D:\project\.agents\tmp\rebaseline-switch-home.mjs`, which moves the previous round's
note into the chain rather than retyping it.

