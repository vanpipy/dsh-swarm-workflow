# The review-queue gear removal

Work item: `review-queue-gear-removal` — the requirement of record for the round
that removes the gear control from the header of the review-queue list column,
and that states what the refresh button is for.

The user asked (2026-12-13, the round that follows the highlight and the
Code-review list column): *"thanks, the setting button can be removed and what
is the usage of the refresh?"* The gear button of the list header read as a
settings button; the user chose to have it removed.

## Part 1 — the design of record

### D1 — what is removed

The list column's header carried two icon buttons: `↻` (refresh) and `⚙` (the
gear). The gear drove one filter: it kept only the items that still carry open
findings, and it stayed pressed while it did.

The gear is removed with everything it owned:

- the button itself (`client.js`, the `dsh-swarm-review-attention` element);
- its label constant `REVIEW_ATTENTION_LABEL` ("Only items with open
  findings");
- its toggle state `view.attentionOnly`;
- the filter in `matches()` that hid the items with no open finding;
- its two CSS rules (the shared hover rule and the `aria-pressed` rule) and the
  empty-state text that named the filter.

Nothing else changes: the row that carries open findings is still **marked** in
the severity colour (a bar down its left edge and the count of the open
findings in that colour), so the work still stands out — it is marked, not
hidden.

The **Settings → Swarm workflow** switch ("Show the review queue in the
sidebar") is a different control and stays: it is the host's own settings page,
and it is what takes the sidebar row away.

### D2 — what the refresh is for, and how it says so

The page **never writes**. The queue is a set of JSON files under
`<workspace>/.agents/reviews/`, and they are written by the `swarm_review` tool
and by the lanes that review something — not by the page. So the page's view of
the queue is a snapshot taken when the page mounts (and when the host's Remote
face arrives).

The refresh button is how the user pulls the newest state into the list: it
bumps `refreshToken`, which re-runs the page's read effect, which lists
`.agents/reviews` again through the host's Remote face and reads each item file
again. Use it right after a review has been recorded and you want to see the
new claims, the new findings or the new state without reloading the window.

Both refresh buttons (the one in the list header and the one in the detail
header) now carry the tooltip **"Read the queue again from .agents/reviews"**,
so the button explains itself instead of only showing a glyph. The accessible
name stays "Read the queue again".

### D3 — what must not drift

- the Settings → Swarm workflow switch, its section and its field
  (`showReviewQueueInSidebar`) stay as they are;
- the highlight (the selected first row, the state mark, the severity bar, the
  sidebar badge) stays as it is;
- the host half (`index.js`, `tools/review/*`) does not change;
- the `swarm_review` host tool still needs a Host restart to join the tool
  registry — that open item is unchanged by this round.

## Part 2 — the requirements

| Id | Requirement | Observable check |
| --- | --- | --- |
| GR-1 | The list header carries the refresh button and no gear: the page holds no element with the class `dsh-swarm-review-attention`, no button with `aria-pressed`, and no button labelled "Only items with open findings". | `test/review-queue-page.test.mjs` — "the list column carries the header of the reference list" |
| GR-2 | The refresh button stays, is still 28×28, keeps the accessible name "Read the queue again", and its tooltip names the directory it reads. | the same check |
| GR-3 | The gear's filter is gone: the list holds every item of the queue, including the items that carry no open finding. | "the list keeps every item: the open findings are marked, not filtered away" |
| GR-4 | The item that carries open findings is still marked in the severity colour (the `inset 2px 0 0` bar). | the same check |
| GR-5 | The plugin's own suite passes and the module-coverage gate passes with the fixture re-recorded (client.js 2030 → 2009 lines; the shipped set 20 modules / 14 712 lines). | `node test/run.mjs`; `node .agents/tmp/rebaseline-g34.mjs --write` |
| GR-6 | The README describes the header as it is and states what the refresh button is for. | `README.md` §"The review queue page" |

## Part 3 — not in scope

- the host half and the `swarm_review` tool: unchanged;
- the item model, the states, the verdict vocabulary: unchanged;
- the Settings → Swarm workflow switch: unchanged;
- the model-facing `swarm_review` tool joining the Host's tool registry: it
  still needs a DSH restart (an open item from the switcher round).

## Part 4 — the evidence

The commands, run in `D:\project\dsh-plugins\dsh-swarm-workflow` with the node
runtime `C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`:

| Command | Result |
| --- | --- |
| `node --check client.js` | exit 0 (the file is 2009 lines) |
| `node test\review-queue-page.test.mjs` | `SUITE CHECKS: 22` / `ALL CHECKS PASSED`, exit 0 |
| `node test\run.mjs` | `31 test suites, 2303 checks executed` / `ALL SUITES PASSED (31 suites, 2303 checks)`, exit 0 |
| `node D:\project\.agents\tmp\rebaseline-g34.mjs` (dry run) | `shipped modules: 20, shipped JavaScript lines: 14712` / `client.js: lineSpan 2030 -> 2009` |
| `node D:\project\.agents\tmp\rebaseline-g34.mjs --write` | wrote `test/fixtures/health-baseline.json` (client.js 2009; the shipped set 20 modules / 14 712 lines) |
| GUI: the profile row `include:swarm-workflow` toggled off and on, then `Ctrl+R` in the DSH window `1640328`, then the **Review queue** row | the header carries ONE icon button (`↻`); the gear is gone; the row still shows the severity bar, the red `5 open`, the selected row, the search field, the tabs with their counts; the detail pane still shows the claims and the status card |

Screenshot of the running GUI: `D:\project\.agents\tmp\evidence\g34-review-queue-no-gear.png`.

### The verdicts

| Id | Requirement | Verdict | Evidence |
| --- | --- | --- | --- |
| GR-1 | The gear control is gone from the list header | met | the suite check finds no `dsh-swarm-review-attention` element, no button with `aria-pressed` and no button labelled "Only items with open findings"; the GUI header carries one icon button |
| GR-2 | The refresh button stays and explains itself | met | the suite check: `aria-label` "Read the queue again", 28×28, `title` "Read the queue again from .agents/reviews" |
| GR-3 | The list keeps every item (no hidden filter) | met | the suite check "the list keeps every item: the open findings are marked, not filtered away" holds 2 items for a 2-item queue |
| GR-4 | An item with open findings is still marked in the severity colour | met | the same check finds the `inset 2px 0 0` bar on the item with open findings; the GUI shows the red bar and the red `5 open` |
| GR-5 | The plugin's suite passes and the baseline is re-recorded | met | `ALL SUITES PASSED (31 suites, 2303 checks)`, exit 0; the fixture records client.js at 2009 lines and the shipped set at 20 modules / 14 712 lines |
| GR-6 | The README describes the header as it is and states what the refresh is for | met | `README.md` §"The review queue page": "header row — the title, the state of the read and a refresh button", and "The refresh button reads the queue again — the queue files under `.agents/reviews`, through the host's Remote face. The page never writes, so this is how the items the `swarm_review` tool has just recorded reach the list." |

### Not covered / unverified

- The model-facing `swarm_review` tool still joins the Host's tool registry only
  after a DSH restart (an open item from the switcher round); this round did
  not change that.
- The host half (`index.js`, `tools/review/*`) was not touched, so nothing in
  the queue's writing side was re-verified beyond the suite that already
  covered it.
- The tooltip of the refresh button was not captured as a picture: a native
  `title` tooltip does not appear in a programmatic screenshot. The attribute
  itself is asserted by the suite.
