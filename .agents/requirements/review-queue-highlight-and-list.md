# Review queue — the highlight and the Code review left pane (G33)

Work item: `review-queue-highlight-and-list`
Workspace: `D:\project\dsh-plugins\dsh-swarm-workflow`
Owner of the files: the client half (`client.js`) and its test (`test/review-queue-page.test.mjs`).
Requirement source: the user, in the GUI session — *"add highlight for the review queue and relayout the
review queue left pane for better view, we can learn from the code review"*.
Style source of record: the **Code review** page of `@deepseek-ai/dsh-experimental-client-ui-forge`
(`src/client/review-page/`), read out of `D:\software\dsh\resources\app.asar`.

## Part 1 — The design

### D1. What "highlight" means here

Three concrete marks, all of them visible without opening anything:

1. **The active row.** The selected item carries the Code review's own active background
   (`--dsw-alias-interactive-bg-active`) through `aria-current='true'`. The page now **auto-selects the
   first visible item**, so the highlight is there on arrival instead of waiting for a click; before this
   round the queue opened with nothing selected and the right pane showed only the empty state.
2. **The attention marks.** The row's glyph carries the state tone (`stateTone`), and the meta line
   prints the open findings in the severity tone (`verdictTone`-style): blocking in
   `--dsw-alias-state-error-primary`, material in `--dsw-alias-state-business-primary`.
3. **The sidebar badge.** The count of items that are not accepted is a filled pill in the sidebar row
   (`--dsw-alias-state-business-primary`), not plain grey text.

### D2. The left pane, in the Code review's shape

The forge list column is: a header row (title + trailing icon buttons), a search box, then the list body.
Our left pane becomes the same four rows:

| Row | The Code review | The review queue after this round |
| --- | --- | --- |
| header | `.listHeader` padding `14px 12px 8px 16px`; `.listTitle` 15px/600/22px; two 28×28 icon buttons | title "Review queue" 15px/600; a refresh icon button and an attention-filter icon button |
| search | `.search` padding `0 12px 8px`, magnifier icon + rounded input | the same, filtering title / subject path / item id |
| switcher | — (the forge groups by sections) | the tab row, restyled as the forge detail tabs (`.tabRow` / `.tabs` / `.tab`), one scrollable row, each tab carrying its count |
| body | `.listBody` padding `0 8px 12px`, overflow-y auto; rows `.item` flex gap 8px padding 8px radius sm, `.item[aria-current='true']` → active background | the same, with the state-tone glyph, a two-line clamped title and the meta line |

The tab row keeps the five segments and their meaning (`data-segment`, `aria-selected`, the filtering
semantics the suite already pins). Only its presentation changes: the pills become the forge's underline
tabs, and the row no longer wraps onto two lines.

### D3. The two icon buttons

- **Refresh** (⟳): re-reads the queue — the same `refreshToken` the detail pane's refresh button already
  uses.
- **Only items with open findings** (⚙, `aria-pressed`): a filter that composes with the tab and the
  search. It is the forge's second header button (the sliders) in the one shape that means something
  here.

### D4. What must not drift

The detail pane (the Code review restyle of the last round), the tool `swarm_review`, the item model, the
settings switch and the sidebar gating stay as they are. The empty detail state stays reachable: with an
empty queue the right pane shows the centred "Select a review item" state again.

## Part 2 — The requirements

| Id | Requirement | Observable check |
| --- | --- | --- |
| HL-1 | The list column is the Code review shape: header row, search box, tab row, list body | the rendered header/search/tabs/body carry the measured values in the table of D2 |
| HL-2 | The tab row is the switcher: five tabs with `data-segment`, `aria-selected`, and a count each; the row wraps instead of scrolling, so every segment stays visible in the narrow list column | the rendered tabs: five, with counts, `flex-wrap: wrap` |
| HL-3 | The search box filters the visible items by title, subject path and id, case-insensitively, and composes with the tab and the attention filter | a search for a substring of the title leaves only the matching item; a search that matches nothing empties the list |
| HL-4 | The refresh button re-reads the queue; the attention button toggles "only items with open findings" | clicking refresh bumps the read; clicking the attention button hides the items without open findings |
| HL-5 | Every row is the Code review row: state-tone glyph, two-line clamped title, meta line with the claims met, the open findings in the severity tone and the updated time | the rendered row carries the glyph, the clamped title and the three meta parts |
| HL-6 | The selected row is highlighted and the page auto-selects the first visible item; the empty detail state stays reachable for an empty queue | the first item carries `aria-current='true'` on arrival; with no items the detail shows the centred empty state |
| HL-7 | The sidebar count of items that are not accepted is a filled badge, and the row still registers and disposes with the settings switch | the rendered count carries the badge style; the switch still removes and restores the row |
| HL-8 | Nothing else drifts: the detail pane values, the segment filtering, the settings section, the tool and the module-coverage baseline | the whole suite is green, the baseline is re-recorded, the README states the suite count |

## Part 3 — Not in scope

- No new host tool, no change to the item model, no change to the queue files under `.agents/reviews/`.
- No separate plugin: everything lands in `dsh-swarm-workflow` (the user's standing constraint).
- No change to the detail pane's content or to the Code review restyle of the last round.
- The model-facing `swarm_review` tool still needs a DSH restart to join the running Host's registry
  (open since G30, a host-side fact, not a defect of this round).

## Part 4 — Evidence (filled as the round runs)

- Style values read from the asar: `D:\software\dsh\resources\app.asar` →
  `dsh-experimental-client-ui-forge/src/client/review-page/ReviewPage.module.css` and
  `ReviewList.module.css`; the design tokens from
  `dsh-client-ui-theme/src/styles/design-platform.css`.
- The GUI check: the Electron app `D:\software\dsh\DeepSeek Harness.exe` (window id `1640328`,
  1920×1032), after `plugin_manager set_plugin target=include:swarm-workflow` and a refresh.
- The suite: `node test/run.mjs` with the runtime node
  `C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`.

### 4.1 What was run, verbatim

| command | result | exit |
| --- | --- | --- |
| `node --check client.js` | no output | 0 |
| `node test\review-queue-page.test.mjs` | `SUITE CHECKS: 22` / `ALL CHECKS PASSED` | 0 |
| `node test\run.mjs` (full runner) | `31 test suites, 2303 checks executed` / `ALL SUITES PASSED (31 suites, 2303 checks)` | 0 |
| `node D:\project\.agents\tmp\rebaseline-g33.mjs --write` | `shipped modules: 20, shipped JavaScript lines: 14733` | 0 |

The full runner was run twice: once after the client change (2303 checks, exit 0) and once after
the last edit to `client.js` (the time label), again `31 suites, 2303 checks, exit 0`. The logs are
`D:\project\.agents\tmp\swarm-suite-g33.log` and `D:\project\.agents\tmp\swarm-suite-g33b.log`.

The baseline was re-recorded with the gate's own measurement rules (a copy in
`D:\project\.agents\tmp\rebaseline-g33.mjs`): only `client.js` moved, 1792 → 2030 lines; the shipped
JavaScript set moves from 20 modules / 14 495 lines to 20 modules / 14 733 lines. `index.js` keeps
its 2977 lines and the four `tools/review` modules keep theirs.

### 4.2 The GUI proof (the running app, not a mock)

After the plugin row was re-enabled (`{"changed":true,"application":"applied"}`) and the window was
refreshed (`ctrl+r`), the **Review queue** page shows:

- the list column header: the title `Review queue`, the status line
  `live · 1 items · session-12624105-fe0c-457c-9ed5-e12f1de254d7`, the refresh button and the
  attention button;
- the search field with its magnifier and the placeholder `Search the review queue`;
- the five tabs with their counts: `All 1`, `Needs review 0`, `In review 0`, `Changes requested 1`,
  `Accepted 0` — all five visible, the row wraps;
- the row `swarm-lab word frequency` with the state dot in the state colour, the meta line
  `changes-requested  8/9 claims  5 open`, the time `2026-12-13 18:45`, the red attention bar down
  the left edge (the item carries a blocking finding) and the selected-row background;
- the sidebar row **Review queue** with the badge `1` in the accent colour.

The detail pane is unchanged from the last round: the state chip `changes-requested`, `8 of 9 met`,
`Open findings blocking 1 · material 2 · non-blocking 2`, AC-1..AC-9 with their verdict chips, and
the Status card on the right.

The settings switch of the last round was checked in the same app: `ctrl+,` opens the host Settings
modal, the nav carries **Swarm workflow**, the section shows the checkbox *Show the review queue in
the sidebar*; unchecking it takes the row out of the sidebar at once (the page then says "The review
queue row is hidden from the sidebar." and offers a button to bring it back), and re-checking it
restores the row and its badge — with no reload.

### 4.3 The verdict table

| id | requirement | verdict | evidence |
| --- | --- | --- | --- |
| HL-1 | The list column is the Code review shape | met | `test/review-queue-page.test.mjs` — "the list column carries the header of the reference list" (the refresh button 28×28, the attention button, the search field) and the GUI screenshot |
| HL-2 | Five tabs with counts, wrapping so all stay visible | met | "each tab carries the count of the items it would show" (All 2, Needs review 1, Accepted 1, In review 0) + the GUI screenshot; the scroll → wrap change is recorded in 4.4 |
| HL-3 | The search box filters and composes | met | "the search field narrows the list" (a search for `beta` leaves the item `beta`) |
| HL-4 | Refresh re-reads; attention toggles "only items with open findings" | met | "the attention button keeps only the items that carry open findings" (`aria-pressed` true while it filters) |
| HL-5 | Every row is the Code review row | met | "the queue is highlighted …" asserts the glyph colours (`state-success-primary` for needs-review, `state-done-primary` for accepted) and the meta parts |
| HL-6 | The selected row is highlighted; the first item is auto-selected; the empty state stays reachable | met | the same check asserts `aria-current` true on the first row; "the centred empty state shows when the queue holds nothing" (an empty queue) |
| HL-7 | The sidebar count is a filled badge; the switch still moves the row | met | "the count at the end of the sidebar row is a badge" (accent background, the count 1) + the GUI toggle |
| HL-8 | Nothing else drifts; the baseline is re-recorded; the README states the suite count | met | the full runner is green (31 suites, 2303 checks, exit 0); the baseline was re-recorded; the README was rewritten for the new list column |

### 4.4 Deviations from the brief

- **HL-2 changed from "one scrollable row" to "the row wraps".** The first GUI build followed the
  reference detail header (`.tabs { overflow-x: auto }`), but the list column is 260–320 px wide
  while the reference detail pane is far wider: the screenshot showed only `All`, `Needs review` and
  `In review`, with `Changes requested` and `Accepted` scrolled out of sight — and the item in the
  queue *is* in `Changes requested`. The row now wraps, so every segment of the switcher is always
  visible. The requirement row was updated to the delivered behaviour rather than the other way
  round.
- The two-line title clamp (`-webkit-line-clamp`) and the state mark are carried by inline styles,
  because the client half cannot import a host package; the hover and selected states are the one
  injected stylesheet the page carries.


