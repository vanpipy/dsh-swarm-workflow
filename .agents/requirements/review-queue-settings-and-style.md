# Review queue: a settings switch and a Code-review-style page

Work item: `review-queue-settings-and-style`
Plugin: `D:\project\dsh-plugins\dsh-swarm-workflow` (v2.0.0, private, installed as a link in the `desktop` profile)
Round: G31 — the round after `review-queue-switcher` (G30)
Status: design of record, frozen before the lanes started. This file is the carrier: the Agent Teams board is not mounted in this session (`team_task_*` is not in the registry and `swarm_task` answers "This session is not a team member").

## The two asks (from the user)

1. "the dsh swarm workflow setting did not have a switcher to control the review queue display in sidebar or not, please help me to add one in it."
2. "the review queu right part did not have a good style, I think we can refer to code review right part to make a new style one."

Ask 1 is a **DSH-native settings switch** owned by this plugin: a boolean that says whether the Review queue appears in the left sidebar. Ask 2 is a **restyle of the Review queue page** so its right-hand part follows the shipped "Code review" page (the forge package's `ReviewPage`/`ReviewDetail`).

## Part 1 — Design of record

### D1. Where the switch lives

DSH lets a plugin own a settings page. The route the shipped code uses:

- **Host half**: the plugin's `Config` carries the field as a **volatile** boolean. `dsh-client-ui-settings/src/index.ts:16-18` is the precedent:
  ```js
  export const Config = z.object({ enabled: DeveloperToolsSettingsFields['enabled'].volatile() })
  ```
  and `src/index.ts:23-25`:
  ```js
  ctx.inject(['settings'], (child) => { child.effect(() => child.settings.configure({ auto: false }, ctx.fiber)) })
  ```
  `configure({ auto: false })` says "this plugin ships its own page, do not auto-generate one".
  Persistence: the Host settings service writes the value into the **active profile's Cordis patch** through `configEditor.edit(entry, …)` (`dsh-settings/src/index.ts:393`, `dsh-settings/README.md:12`). It survives restarts and it is the Host's own configuration store.
- **Client half**: the page is a `settings.section` contribution — `dsh-client-ui-settings/src/client/contract/slots.ts:80` (`kind: 'list'`, `scope: 'root'`). The nav lists every entry (`slots.ts:68-79`), so the section appears in Settings whether or not the plugin is a bundle. The account package is the working precedent (`dsh-client-ui-settings-account/src/client/index.ts` @18168): register inside `ctx.slots.inject('settings.section', …)` with `{ name, id, order, label, locale, inject }`, and the returned disposer removes it.
- **Read/write**: `ctx.configForms.get(entryId)` returns a `ConfigForm` with `getSnapshot()`, `subscribe(listener)`, `set(field, value)`, `mutate(ops, revision)` (`dsh-client-ui-settings/src/client/config-form.ts:4398/4466/4815/11744`). `set` ends in `ctx.remote.settings.mutate(ns, ops, revision)` (`config-form.ts:134`). `ctx.configForms.whileServed(namespaces, register)` keeps a registration alive only while the Host serves one of those namespaces (`config-form.ts:12635`).

### D2. The namespace and the field

- Namespace = the **profile entry id**, i.e. the `id` of the row this plugin's patch inserts: `cordis.patch.yml` inserts `id: swarm-workflow, name: 'dsh-swarm-workflow'`, so the namespace is **`swarm-workflow`**. The host reads it as `entry.options.id` (`dsh-settings/src/index.ts:317`).
- Because that mapping is an inference, the client half **probes both** `'swarm-workflow'` and `'dsh-swarm-workflow'` through `whileServed` and uses whichever the Host actually serves. The field name is the same on both sides.
- Field name: **`showReviewQueueInSidebar`**, default `true`.
- The client half cannot import a host module (client bundle purity, `config-form.ts:229-235`), so the namespace and the field name are literals on the client side; a test asserts that the host's names and the client's literals agree.

### D3. Dependency

The plugin's `Config` must be a schemastery schema, and the plugin lives outside the host's `node_modules`, so the schema library has to be a real dependency of the plugin: **`@deepseek-ai/schemastery@3.20.0`** (the version the Host itself ships; the npm registry is reachable from this machine — `npm view @deepseek-ai/schemastery version` → `3.20.0`). The host and the client must not share this: the client needs only the two strings.

### D4. What the switch controls

- The sidebar row `sidebar.panellist` id **`swarm-review`** (label "Review queue") and the trailing count `sidebar.panellist.trailing` id `swarm-review` are registered **only while the switch is on**.
- The `main` page key `swarm-review` stays registered (it is keyed, and the sidebar row is its only entry point); with the switch off the page says so and offers the switch back, so the user can never be locked out.
- Turning the switch off removes the row **without a restart**: the client keeps the disposer returned by `ctx.slots.register(...)` and disposes/re-registers it when the value changes (`slots.ts:51940` — "returns disposer removing the registration"; the account package does exactly this with `unregister ??= ctx.slots.register(…)` / `unregister?.()`).
- When the settings service is missing (a host without the settings client), the plugin still loads, the row stays visible, and the page says the setting is unavailable.

### D5. The new page style

The reference is the shipped "Code review" page — `dsh-experimental-client-ui-forge/src/client/review-page/ReviewPage.tsx` + `ReviewPage.module.css`. Measured values (all from that CSS module):

- Frame: `.page { display: grid; grid-template-columns: minmax(260px, 320px) minmax(0, 1fr); height: 100%; min-height: 0; color: var(--dsw-alias-label-primary); font-size: var(--dsh-content-font-size-secondary, 13px); line-height: 20px; }` (css:22).
- Left pane: title bar, the search box, the list; a `0.5px` right border.
- Right pane (`.detail`, css:687): `.detailHeader { padding: 12px 20px 0; border-bottom: 0.5px solid var(--dsw-alias-border-l3); }` (css:694); `.detailBar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-height: 32px; }` (css:701); `.detailTitle { margin: 8px 0 4px; font-size: 20px; font-weight: 600; line-height: 28px; }` (css:893); `.detailMeta { font-size: 12px; color: var(--dsw-alias-label-tertiary); gap: 0 6px; }` (css:901).
- Chips and pills: `.stateChip { padding: 2px 10px 2px 8px; border-radius: 999px; background: var(--dsw-alias-card-fill); color: var(--dsw-alias-label-secondary); font-size: 12px; }` (css:719); tone variants mix the state colour at 12 % (css:757/762/767). `.label { padding: 0 8px; border: 0.5px solid var(--dsw-alias-border-l2); border-radius: 999px; font-size: 12px; line-height: 18px; }` (css:817).
- Body: `.summary { display: grid; grid-template-columns: minmax(0, 1fr) minmax(280px, 340px); gap: 24px; align-items: start; padding: 16px 20px 24px; }` (css:1051/1060); the status card `.statusCard { border: 0.5px solid var(--dsw-alias-border-l3); border-radius: var(--dsw-radius-md, 8px); }` (css:1367) with `.statusHead { font-size: 12px; color: var(--dsw-alias-label-secondary); min-height: 34px; padding: 0 12px; }` (css:1391) and `.statusLine { min-height: 30px; padding: 0 8px; border-radius: var(--dsw-radius-sm); }` (css:1424).
- Empty state: `.centered { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; padding: 32px 16px; }` (css:652); `.emptyTitle { font-weight: 600; color: var(--dsw-alias-label-primary); }` (css:668); `.emptyHint { max-width: 420px; font-size: 12px; color: var(--dsw-alias-label-tertiary); }` (css:674).
- Tokens: `--dsw-alias-bg-base`, `--dsw-alias-bg-layer-1`, `--dsw-alias-card-fill`, `--dsw-alias-border-l2/l3`, `--dsw-alias-label-primary/secondary/tertiary`, `--dsw-alias-state-business-primary` (accent `#4176e6` light / `#7aaaff` dark), `--dsw-alias-state-success-primary`, `--dsw-alias-state-error-primary`, `--dsw-alias-state-done-primary`, `--dsw-alias-interactive-bg-hover`, `--dsw-radius-sm/md/lg` (8/12/16 px), `--dsw-elevation-prominent`. They are defined on `body` of the app document, so they resolve inside the plugin's page.
- The client half is plain JS with inline styles, so pseudo-classes are unavailable inline: the page injects **one** scoped `<style>` element for the hover and selected states, and everything else is an inline style object using the tokens above.

### D6. What the right-hand part shows

The right pane is the **selected item's detail**, mirroring the reference: header bar (state chip, subject path, count pills, refresh action), title, meta row, then a two-column body — the claims list on the left (one row per claim: id, verdict chip, text) and the status card on the right (state, claim counts, open findings by severity, updated, provenance). With nothing selected: the reference's centred empty state.

### D7. Ownership and lanes

| Lane | Files | May not touch |
| --- | --- | --- |
| A — host | `index.js`, `package.json` (+ its `package-lock.json`), one new test file under `test/` | `client.js`, `test/fixtures/health-baseline.json`, every other test file |
| B — client | `client.js`, `test/client-registration.test.mjs` (or one new client test file) | `index.js`, `package.json`, `test/fixtures/health-baseline.json`, the host test file |

The Coordinator re-records `test/fixtures/health-baseline.json` after both lanes land, and runs the whole suite and the GUI check.

## Part 2 — Requirements

### RS-1 — The plugin owns a DSH settings section
The plugin registers a `settings.section` entry with id `swarm-workflow` that appears in the Settings navigation and renders one control: "Show the review queue in the sidebar", on by default.
*Check:* the client half registers `{ name: 'settings.section', id: 'swarm-workflow', … }` and the section renders a switch bound to `showReviewQueueInSidebar`.

### RS-2 — The value is a volatile field of the plugin's own Config
The host half exports a `Config` whose `showReviewQueueInSidebar` field is volatile (editable live) and defaults to `true`, and it calls `settings.configure({ auto: false }, ctx.fiber)` so the Host does not auto-generate a second page for it.
*Check:* the host test asserts the exported schema has the volatile boolean with the default, and that `apply` asks the `settings` service to configure with `auto: false`.

### RS-3 — The switch survives a restart and is readable by the client
The value is stored by the Host settings service in the active profile patch; the client reads it through `ctx.configForms.get(namespace)` and writes it with `form.set('showReviewQueueInSidebar', value)`.
*Check:* the client test drives a fake `configForms` service and asserts the read path and the write path.

### RS-4 — The sidebar row follows the switch, live
With the switch on, the "Review queue" row and its count are registered; turning the switch off removes them without a restart; turning it on brings them back. The `main` page stays reachable and explains itself when the row is hidden.
*Check:* the client test flips the fake form's value and asserts the row registration is disposed and re-created.

### RS-5 — The plugin still loads without the settings service
If the `settings` service (host) or `configForms` (client) is absent, the plugin loads, the review queue row stays visible, and the page says the setting is unavailable. No unhandled rejection, no crash.
*Check:* the client test runs the half with no `configForms` and asserts the page still renders.

### RS-6 — The page follows the Code review reference
The Review queue page is a two-pane page: a left pane (`minmax(260px, 320px)`) with the title, the segmented switcher and the item list, and a right pane that shows the selected item's detail, or the reference's centred empty state when nothing is selected. The right pane's header, chips, pills, title, meta row, body grid and status card use the reference's measured values and the `--dsw-*` tokens.
*Check:* the client test asserts the rendered style carries the two-pane grid template, the detail header's padding and border, the chip radius, and the empty state's title and hint; a mutant that removes the grid template turns the check red.

### RS-7 — The switcher still filters
The five segments (All, Needs review, In review, Changes requested, Accepted) still filter the list, and the segment buttons keep their `data-segment` attribute.
*Check:* the existing client checks for the segments keep passing.

### RS-8 — Nothing else drifts
The existing suite stays green; the shipped-module set, its line spans and the recorded baseline are re-recorded by the Coordinator with the round named in `updatedBy`, `updatedAt` and `previous`/`previousNote`.
*Check:* `node test/run.mjs` → ALL SUITES PASSED; the module-coverage suite passes against the re-recorded fixture.

### RS-9 — The look is verified in the running app
The DSH GUI shows the new page and the new Settings section, and the switch removes and restores the sidebar row.
*Check:* screenshots of the Review queue page and of the Settings section, plus the sidebar before and after the switch.

## Part 3 — Not in scope

- No new model-facing tool; `swarm_review` keeps its four ops.
- No change to the item file format (`.agents/reviews/<item>.json`), the claim verdicts or the finding severities.
- No new Remote namespace and no profile rebuild: the value rides the Host's existing settings service.
- No worktree, no branch, no change to `cordis.patch.yml`'s row id (the namespace depends on it).
- The `swarm_review` model tool still needs a Host restart before it joins the model's tool list — that is a known open item from G30, not part of this round.

## Part 4 — Evidence

- Design sources: the ASAR at `D:\software\dsh\resources\app.asar`, read with `node D:\project\dsh-plugins\dsh-swarm-workflow\.agents\tools\asar-read.mjs <asar> read|grep <path>`.
- GUI: the running Electron app `D:\software\dsh\DeepSeek Harness.exe` (window id 1640328); the plugin's client bundle is reloaded by toggling the profile row `include:swarm-workflow` off and on (`plugin_manager set_plugin`), then refreshing the window.
- The host half of the plugin is imported by the Host at profile boot; a plugin toggle does not re-apply it, so the model-facing `swarm_review` tool takes effect on the next Host start. The **settings** half needs no restart: the host's settings service reads the plugin's `Config` at runtime, so the section, the switch and the persisted value are live in the running app (verified below).

### What ran (verbatim)

```
PS> & $node test\run.mjs        # $node = C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe
                                  # workdir D:\project\dsh-plugins\dsh-swarm-workflow
31 test suites, 2296 checks executed
ALL SUITES PASSED (31 suites, 2296 checks)
exit code: 0
```
(The first run of the round failed with exactly one check — `inventory: the README states the number of suites the runner runs -> the README states 29 suites; the runner runs 31` — because `test/method.test.mjs:705` compares the README's claim with the runner's own list. The README was corrected to 31 suites and the run is green.)

```
PS> & $node test\settings-config.test.mjs
SUITE CHECKS: 18
ALL CHECKS PASSED (18)
exit code: 0
```

### The GUI check (RS-9)

The running Electron app (`D:\software\dsh\DeepSeek Harness.exe`, window id 1640328), after `plugin_manager set_plugin target=include:swarm-workflow` (off, then on) and a Ctrl+R refresh:

| What | What the screen showed |
| --- | --- |
| The sidebar | `Plugins`, `Automation tasks`, `Code review`, `Review queue` with the trailing count `1`, `More` |
| The Review queue page | the two-pane layout: the left pane carries the title, the status line `live · 1 items · session-12624105-fe0c-457c-9ed5-e1d1de254d7`, the five segments and the item `swarm-lab word frequency` (`changes-requested 8/9 claims 5 open`); the right pane shows the reference's centred empty state, `Select a review item` / `The claims of the selected item, its state and what is still open show here.` — the list column was relaid out in the next round (`.agents/requirements/review-queue-highlight-and-list.md`): it now carries the Code review header, the search field, the tabs with their counts and the highlighted rows, and the first item is selected on arrival |
| The item's detail | the header bar (`changes-requested` chip, the requirement set's path, `8/9 claims`, `5 open`, the refresh action), the title, the meta row, the claims list with a verdict chip per claim (`AC-1 … AC-8` green `met`, `AC-9` red `not-met`) and the `Status` card (state, `8 of 9 met`, `Open findings  blocking 1 · material 2 · non-blocking 2`, updated, provenance) |
| The Settings section | `Settings → Swarm workflow` in the left nav; the section shows one checkbox, `Show the review queue in the sidebar`, checked |
| The switch, off | the sidebar row `Review queue` disappears at once, and the page says `The review queue row is hidden from the sidebar.` with the button `Show the review queue in the sidebar` |
| The switch, on | the sidebar row comes back at once, with its count |
| The persisted value | `C:\Users\leroy\.dsh\profiles\desktop\cordis.patch.yml:91-94` — `- id: swarm-workflow` / `name: dsh-swarm-workflow` / `config:` / `showReviewQueueInSidebar: true` (the host wrote it; the file's mtime is the minute of the toggle) |

### The verdict

| Requirement | Verdict | Why |
| --- | --- | --- |
| RS-1 — the plugin owns a DSH settings section | met | `Settings → Swarm workflow` in the app's own Settings dialog; the section is registered as `settings.section` id `swarm-workflow` (client.js:1762) |
| RS-2 — the value is a volatile field of the plugin's own Config | met | `Config` is `schemastery.object({ showReviewQueueInSidebar: boolean().default(true).volatile() })` (index.js:110-123); the probe printed `meta: {"default":true,"volatile":true}` |
| RS-3 — the switch survives a restart and is readable by the client | met | the host persisted it in the profile patch (`showReviewQueueInSidebar: true` under the plugin's own row) and the client reads the value back through the host's config form |
| RS-4 — the sidebar row follows the switch, live | met | the GUI: the row disappears and comes back at once, in both directions, without a reload |
| RS-5 — the plugin still loads without the settings service | met | `test/settings-config.test.mjs` (the host half: `apply` does not throw without `settings`) and `test/review-queue-page.test.mjs` (the client half: the page renders without `configForms`) |
| RS-6 — the page follows the Code review reference | met | the GUI detail pane and the measured values; the mutant that removes the grid template turns the check red |
| RS-7 — the switcher still filters | met | the five segments and `data-segment` are asserted by the client suite and rendered in the GUI |
| RS-8 — nothing else drifts | met | `ALL SUITES PASSED (31 suites, 2303 checks)`, exit 0; the baseline fixture re-recorded by the Coordinator with the round named in `updatedBy`, `updatedAt` and `previous`/`previousNote` (the check count moved from 2296 to 2303 with the next round's new checks) |
| RS-9 — the look is verified in the running app | met | the table above: the page, the detail pane, the Settings section, the switch in both directions, the persisted value |

### Not covered / unverified

- The model-facing `swarm_review` tool still joins the Host's registry only after a Host restart: `cordis_inspect` → `Tool.listTools` lists `swarm_worktree`, `swarm_task`, `swarm_graph`, `swarm_child`, `swarm_lsp` and no `swarm_review`. That is the known open item from G30, restated in Part 3; this round did not change it.
- The plugin's own labels are literal English; the locale files are still carried but unread (unchanged from G30).
- The switch was verified in the desktop profile only.
